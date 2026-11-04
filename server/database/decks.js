import crypto from 'node:crypto';
import { isDeckColor, pickUnusedDeckColor } from '../../shared/deckColors.js';
import { getPool, fetchCards, mapDeck, ownedDeck, ownedCard } from './core.js';

export async function listDecks(userId) {
  const { rows } = await getPool().query(
    'SELECT id, name, practised, color, created_at, updated_at FROM decks WHERE user_id = $1 ORDER BY updated_at DESC, created_at DESC, id',
    [userId]
  );
  const decks = [];
  for (const row of rows) {
    decks.push(mapDeck(row, await fetchCards(row.id)));
  }
  return decks;
}

export async function getDeck(userId, id) {
  const row = await ownedDeck(userId, id);
  if (!row) return null;
  return mapDeck(row, await fetchCards(id));
}

export async function createDeck(userId, { id, name, practised = 0, cards = [], color }) {
  const p = getPool();
  const client = await p.connect();
  const deckId = id || crypto.randomUUID();
  const safePractised = Math.max(0, Math.floor(Number(practised) || 0));
  let deckColor = isDeckColor(color) ? color : null;
  const now = Date.now();
  try {
    await client.query('BEGIN');
    if (!deckColor) {
      const used = await client.query(
        'SELECT DISTINCT color FROM decks WHERE user_id = $1',
        [userId]
      );
      deckColor = pickUnusedDeckColor(used.rows.map((r) => r.color));
    }
    await client.query(
      'INSERT INTO decks (id, user_id, name, practised, color, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $6)',
      [deckId, userId, name, safePractised, deckColor, now]
    );
    let position = 0;
    for (const card of cards) {
      const cardId = card.id || crypto.randomUUID();
      const score = Math.max(0, Math.min(3, Number(card.score) || 0));
      await client.query(
        'INSERT INTO cards (id, deck_id, front, back, type, score, position) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [cardId, deckId, card.front, card.back, card.type || 'oneway', score, position++]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return getDeck(userId, deckId);
}

export async function renameDeck(userId, id, name) {
  const { rows } = await getPool().query(
    'UPDATE decks SET name = $3, updated_at = $4 WHERE id = $1 AND user_id = $2 RETURNING id, name, practised, color, created_at, updated_at',
    [id, userId, name, Date.now()]
  );
  if (rows.length === 0) return null;
  return mapDeck(rows[0], await fetchCards(id));
}

export async function setDeckColor(userId, id, color) {
  const { rows } = await getPool().query(
    'UPDATE decks SET color = $3, updated_at = $4 WHERE id = $1 AND user_id = $2 RETURNING id, name, practised, color, created_at, updated_at',
    [id, userId, color, Date.now()]
  );
  if (rows.length === 0) return null;
  return mapDeck(rows[0], await fetchCards(id));
}

export async function deleteDeck(userId, id) {
  const { rowCount } = await getPool().query(
    'DELETE FROM decks WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  return rowCount > 0;
}

export async function addCards(userId, deckId, cards) {
  const p = getPool();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const owned = await client.query(
      'SELECT 1 FROM decks WHERE id = $1 AND user_id = $2',
      [deckId, userId]
    );
    if (owned.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    const { rows: posRows } = await client.query(
      'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM cards WHERE deck_id = $1',
      [deckId]
    );
    let position = posRows[0].next;
    const created = [];
    for (const card of cards) {
      const cardId = card.id || crypto.randomUUID();
      const score = Math.max(0, Math.min(3, Number(card.score) || 0));
      await client.query(
        'INSERT INTO cards (id, deck_id, front, back, type, score, position) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [cardId, deckId, card.front, card.back, card.type || 'oneway', score, position++]
      );
      created.push({
        id: cardId,
        front: card.front,
        back: card.back,
        type: card.type || 'oneway',
        score,
      });
    }
    await client.query('UPDATE decks SET updated_at = $2 WHERE id = $1', [deckId, Date.now()]);
    await client.query('COMMIT');
    return created;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function getCard(userId, id) {
  const row = await ownedCard(userId, id);
  if (!row) return null;
  return {
    id: row.id,
    front: row.front,
    back: row.back,
    type: row.type || 'oneway',
    score: row.score,
  };
}

export async function updateCard(userId, id, patch) {
  const owned = await ownedCard(userId, id);
  if (!owned) return null;
  const sets = [];
  const values = [];
  let i = 1;
  if (patch.front !== undefined) {
    sets.push(`front = $${i++}`);
    values.push(patch.front);
  }
  if (patch.back !== undefined) {
    sets.push(`back = $${i++}`);
    values.push(patch.back);
  }
  if (patch.type !== undefined) {
    sets.push(`type = $${i++}`);
    values.push(patch.type);
  }
  if (patch.score !== undefined) {
    sets.push(`score = $${i++}`);
    values.push(Math.max(0, Math.min(3, Number(patch.score) || 0)));
  }
  if (sets.length === 0) return getCard(userId, id);
  values.push(id);
  const { rows } = await getPool().query(
    `UPDATE cards SET ${sets.join(', ')} WHERE id = $${i} RETURNING id, front, back, type, score`,
    values
  );
  if (rows.length) {
    await getPool().query('UPDATE decks SET updated_at = $2 WHERE id = $1', [
      owned.deck_id,
      Date.now(),
    ]);
  }
  return rows.length ? rows[0] : null;
}

export async function deleteCard(userId, id) {
  const owned = await ownedCard(userId, id);
  if (!owned) return false;
  await getPool().query('DELETE FROM cards WHERE id = $1', [id]);
  await getPool().query('UPDATE decks SET updated_at = $2 WHERE id = $1', [
    owned.deck_id,
    Date.now(),
  ]);
  return true;
}

export async function moveCard(userId, id, toDeckId) {
  const p = getPool();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const owned = await client.query(
      `SELECT c.deck_id FROM cards c JOIN decks d ON d.id = c.deck_id
        WHERE c.id = $1 AND d.user_id = $2`,
      [id, userId]
    );
    if (owned.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    const target = await client.query(
      'SELECT 1 FROM decks WHERE id = $1 AND user_id = $2',
      [toDeckId, userId]
    );
    if (target.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    const { rows: posRows } = await client.query(
      'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM cards WHERE deck_id = $1',
      [toDeckId]
    );
    const { rows } = await client.query(
      'UPDATE cards SET deck_id = $2, position = $3 WHERE id = $1 RETURNING id, front, back, type, score',
      [id, toDeckId, posRows[0].next]
    );
    const now = Date.now();
    await client.query('UPDATE decks SET updated_at = $2 WHERE id IN ($1, $3)', [
      owned.rows[0].deck_id,
      now,
      toDeckId,
    ]);
    await client.query('COMMIT');
    return rows.length ? rows[0] : null;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function applyScores(userId, deckId, scores) {
  const p = getPool();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const owned = await client.query(
      'SELECT 1 FROM decks WHERE id = $1 AND user_id = $2',
      [deckId, userId]
    );
    if (owned.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    for (const [cardId, score] of Object.entries(scores || {})) {
      const clamped = Math.max(0, Math.min(3, Number(score) || 0));
      await client.query(
        'UPDATE cards SET score = $2 WHERE id = $1 AND deck_id = $3',
        [cardId, clamped, deckId]
      );
    }
    await client.query('UPDATE decks SET practised = practised + 1, updated_at = $2 WHERE id = $1', [
      deckId,
      Date.now(),
    ]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return getDeck(userId, deckId);
}

// Ponastavi napredek vseh flashcardov v kompletu (score → 0).
export async function resetDeckProgress(userId, deckId) {
  const p = getPool();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const owned = await client.query(
      'SELECT 1 FROM decks WHERE id = $1 AND user_id = $2',
      [deckId, userId]
    );
    if (owned.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    await client.query('UPDATE cards SET score = 0 WHERE deck_id = $1', [deckId]);
    await client.query('UPDATE decks SET updated_at = $2 WHERE id = $1', [deckId, Date.now()]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return getDeck(userId, deckId);
}
