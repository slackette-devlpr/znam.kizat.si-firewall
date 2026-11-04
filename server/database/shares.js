import crypto from 'node:crypto';
import { DEFAULT_DECK_COLOR } from '../../shared/deckColors.js';
import { getPool } from './core.js';

// --- Deljenje kompletov s sošolci ---

// Ustvari zahtevo za deljenje kompleta. Vrne null, če komplet ne obstaja
// ali ne pripada pošiljatelju; `already` označuje obstoječo nerešeno zahtevo.
export async function createShareRequest(fromUserId, deckId, toUserId) {
  const p = getPool();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const owned = await client.query(
      'SELECT id FROM decks WHERE id = $1 AND user_id = $2',
      [deckId, fromUserId]
    );
    if (owned.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    const existing = await client.query(
      `SELECT id FROM share_requests
        WHERE deck_id = $1 AND to_user_id = $2 AND status = 'pending'`,
      [deckId, toUserId]
    );
    if (existing.rows.length > 0) {
      await client.query('COMMIT');
      return { already: true, request: { id: existing.rows[0].id } };
    }
    const id = crypto.randomUUID();
    await client.query(
      `INSERT INTO share_requests (id, deck_id, from_user_id, to_user_id, status, created_at)
       VALUES ($1, $2, $3, $4, 'pending', $5)`,
      [id, deckId, fromUserId, toUserId, Date.now()]
    );
    await client.query('COMMIT');
    return { already: false, request: { id } };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Nerešene zahteve za prejemnika (s podatki za prikaz v pojavnem oknu).
export async function listPendingShares(toUserId) {
  const { rows } = await getPool().query(
    `SELECT r.id, r.deck_id, r.created_at, d.name AS deck_name, u.email AS from_email
       FROM share_requests r
       JOIN decks d ON d.id = r.deck_id
       JOIN users u ON u.id = r.from_user_id
      WHERE r.to_user_id = $1 AND r.status = 'pending'
      ORDER BY r.created_at, r.id`,
    [toUserId]
  );
  return rows.map((r) => ({
    id: r.id,
    deckId: r.deck_id,
    deckName: r.deck_name,
    fromEmail: r.from_email,
    createdAt: Number(r.created_at),
  }));
}

// Reši zahtevo (sprejmi ali zavrni). Ob sprejetju komplet prekopira k prejemniku.
export async function resolveShareRequest(requestId, toUserId, accept) {
  const p = getPool();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const req = await client.query(
      `SELECT id, deck_id, from_user_id, status
         FROM share_requests WHERE id = $1 AND to_user_id = $2 FOR UPDATE`,
      [requestId, toUserId]
    );
    if (req.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    const r = req.rows[0];
    if (r.status !== 'pending') {
      await client.query('COMMIT');
      return { status: 'already' };
    }
    if (!accept) {
      await client.query(`UPDATE share_requests SET status = 'declined' WHERE id = $1`, [requestId]);
      await client.query('COMMIT');
      return { status: 'declined' };
    }

    const src = await client.query('SELECT id, name, color FROM decks WHERE id = $1', [r.deck_id]);
    if (src.rows.length === 0) {
      await client.query(`UPDATE share_requests SET status = 'declined' WHERE id = $1`, [requestId]);
      await client.query('COMMIT');
      return { status: 'gone' };
    }
    const cards = await client.query(
      'SELECT front, back, type FROM cards WHERE deck_id = $1 ORDER BY position, id',
      [r.deck_id]
    );
    const newDeckId = crypto.randomUUID();
    const color = src.rows[0].color || DEFAULT_DECK_COLOR;
    await client.query(
      'INSERT INTO decks (id, user_id, name, practised, color, created_at, updated_at) VALUES ($1, $2, $3, 0, $4, $5, $5)',
      [newDeckId, toUserId, src.rows[0].name, color, Date.now()]
    );
    if (cards.rows.length > 0) {
      const values = [];
      const params = [];
      for (let position = 0; position < cards.rows.length; position++) {
        const c = cards.rows[position];
        const offset = position * 6;
        values.push(
          `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, 0, $${offset + 6})`
        );
        params.push(
          crypto.randomUUID(),
          newDeckId,
          c.front,
          c.back,
          c.type || 'oneway',
          position
        );
      }
      await client.query(
        `INSERT INTO cards (id, deck_id, front, back, type, score, position)
         VALUES ${values.join(', ')}`,
        params
      );
    }
    await client.query(`UPDATE share_requests SET status = 'accepted' WHERE id = $1`, [requestId]);
    await client.query('COMMIT');
    return { status: 'accepted', deck: { id: newDeckId, name: src.rows[0].name } };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
