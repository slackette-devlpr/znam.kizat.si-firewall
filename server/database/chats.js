import { sanitizeChatPreview } from '../../shared/chatPreview.js';
import { getPool } from './core.js';

// --- Pogovori (Tutor) — vsak uporabnik ima svoje pogovore in sporočila ---

export async function listChats(userId) {
  const { rows } = await getPool().query(
    `SELECT c.id, c.title, c.created_at, c.updated_at,
            COUNT(m.id)::int AS message_count,
            (SELECT mm.text FROM messages mm
              WHERE mm.chat_id = c.id AND NULLIF(BTRIM(mm.text), '') IS NOT NULL
              ORDER BY mm.position DESC, mm.id DESC LIMIT 1) AS last_text,
            (SELECT mm.image FROM messages mm
              WHERE mm.chat_id = c.id AND mm.image IS NOT NULL
              ORDER BY mm.position DESC, mm.id DESC LIMIT 1) AS last_image
       FROM chats c
       LEFT JOIN messages m ON m.chat_id = c.id
      WHERE c.user_id = $1
      GROUP BY c.id
      ORDER BY c.updated_at DESC, c.id`,
    [userId]
  );
  return rows.map((r) => {
    const lastText = sanitizeChatPreview(r.last_text);
    return {
      id: r.id,
      title: r.title,
      createdAt: Number(r.created_at),
      updatedAt: Number(r.updated_at),
      messageCount: r.message_count,
      preview: lastText ? lastText.slice(0, 160) : r.last_image ? 'Slika' : '',
    };
  });
}

export async function getChat(userId, id) {
  const { rows } = await getPool().query(
    'SELECT id, title, created_at, updated_at FROM chats WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (rows.length === 0) return null;
  const messages = await listMessages(userId, id);
  return {
    id: rows[0].id,
    title: rows[0].title,
    createdAt: Number(rows[0].created_at),
    updatedAt: Number(rows[0].updated_at),
    messages,
  };
}

export async function createChat(userId, { id, title }) {
  const chatId = id || crypto.randomUUID();
  const name = String(title || 'Nov pogovor').trim().slice(0, 100) || 'Nov pogovor';
  const now = Date.now();
  await getPool().query(
    'INSERT INTO chats (id, user_id, title, created_at, updated_at) VALUES ($1, $2, $3, $4, $4)',
    [chatId, userId, name, now]
  );
  return { id: chatId, title: name, createdAt: now, updatedAt: now, messageCount: 0 };
}

export async function renameChat(userId, id, title) {
  const name = String(title || '').trim().slice(0, 100);
  const { rows } = await getPool().query(
    'UPDATE chats SET title = $3 WHERE id = $1 AND user_id = $2 RETURNING id, title, created_at, updated_at',
    [id, userId, name]
  );
  if (rows.length === 0) return null;
  return {
    id: rows[0].id,
    title: rows[0].title,
    createdAt: Number(rows[0].created_at),
    updatedAt: Number(rows[0].updated_at),
  };
}

export async function deleteChat(userId, id) {
  const { rowCount } = await getPool().query(
    'DELETE FROM chats WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  return rowCount > 0;
}

export async function listMessages(userId, chatId) {
  const { rows } = await getPool().query(
    `SELECT m.id, m.role, m.text, m.image, m.reasoning
       FROM messages m JOIN chats c ON c.id = m.chat_id
      WHERE m.chat_id = $1 AND c.user_id = $2
      ORDER BY m.position, m.id`,
    [chatId, userId]
  );
  return rows.map((r) => ({
    id: r.id,
    role: r.role,
    text: r.text,
    image: r.image,
    reasoning: r.reasoning,
  }));
}

export async function addMessage(userId, chatId, message) {
  const p = getPool();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const owned = await client.query(
      'SELECT 1 FROM chats WHERE id = $1 AND user_id = $2',
      [chatId, userId]
    );
    if (owned.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    const { rows: posRows } = await client.query(
      'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM messages WHERE chat_id = $1',
      [chatId]
    );
    const id = message.id || crypto.randomUUID();
    await client.query(
      `INSERT INTO messages (id, chat_id, role, text, image, reasoning, position, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        chatId,
        message.role,
        message.text || '',
        message.image || null,
        message.reasoning || null,
        posRows[0].next,
        Date.now(),
      ]
    );
    await client.query('UPDATE chats SET updated_at = $2 WHERE id = $1', [chatId, Date.now()]);
    await client.query('COMMIT');
    return {
      id,
      role: message.role,
      text: message.text || '',
      image: message.image || null,
      reasoning: message.reasoning || null,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
