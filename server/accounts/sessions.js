import { getPool } from '../database/core.js';
import {
  ApiError,
  SESSION_TTL_MS,
  dailyTopUp,
  hashToken,
  hoursUntilNextTopUp,
  makeToken,
  normalizeEmail,
} from './core.js';

export async function createSession(userId) {
  const token = makeToken();
  const now = Date.now();
  await getPool().query(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ($1, $2, $3, $4)',
    [hashToken(token), userId, now, now + SESSION_TTL_MS]
  );
  return token;
}

export async function deleteSession(token) {
  await getPool().query('DELETE FROM sessions WHERE token = $1', [hashToken(token)]);
}

// Omejevalnik pogostosti zahtev (rate limiting). Vezan je na bazo, da deluje
// tudi v okolju Vercel (serverless), kjer proces nima trajnega pomnilnika.
export async function rateLimit(key, { windowMs, max }) {
  const now = Date.now();
  const cutoff = now - windowMs;
  const { rows } = await getPool().query(
    `INSERT INTO rate_limits (key, window_start, count)
     VALUES ($1, $2, 1)
     ON CONFLICT (key) DO UPDATE SET
       window_start = CASE WHEN rate_limits.window_start <= $3 THEN $2 ELSE rate_limits.window_start END,
       count = CASE WHEN rate_limits.window_start <= $3 THEN 1 ELSE rate_limits.count + 1 END
     RETURNING count`,
    [key, now, cutoff]
  );
  if (Number(rows[0].count) > max) {
    throw new ApiError(429, 'Preveč zahtev. Poskusi znova čez nekaj časa.');
  }
  // Občasno počistimo pretekle vnose, da tabela ne raste neomejeno.
  if (Math.random() < 0.02) {
    await getPool().query('DELETE FROM rate_limits WHERE window_start <= $1', [cutoff]).catch(() => {});
  }
}

export async function getUserByToken(token) {
  if (!token) return null;
  const { rows } = await getPool().query(
    `SELECT u.id, u.email, u.tokens, u.tokens_updated_at, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = $1 AND s.expires_at > $2`,
    [hashToken(token), Date.now()]
  );
  return rows.length ? rows[0] : null;
}

// Poišči uporabnika po e-poštnem naslovu (za deljenje kompletov).
export async function getUserByEmail(email) {
  const normalized = normalizeEmail(email);
  const { rows } = await getPool().query(
    'SELECT id, email FROM users WHERE email = $1',
    [normalized]
  );
  return rows.length ? rows[0] : null;
}

// Uporabnik s svežim stanjem kreditov (dnevno polnjenje se tudi shrani).
export async function getUserWithTokens(userId) {
  const p = getPool();
  const { rows } = await p.query(
    'SELECT id, email, tokens, tokens_updated_at, created_at FROM users WHERE id = $1',
    [userId]
  );
  if (rows.length === 0) return null;
  const user = rows[0];
  const topped = dailyTopUp(user.tokens, user.tokens_updated_at);
  if (topped.tokens !== user.tokens || topped.updatedAt !== user.tokens_updated_at) {
    await p.query('UPDATE users SET tokens = $1, tokens_updated_at = $2 WHERE id = $3', [
      topped.tokens,
      topped.updatedAt,
      userId,
    ]);
  }
  return {
    id: user.id,
    email: user.email,
    tokens: topped.tokens,
    nextTopUpHours: hoursUntilNextTopUp(topped.updatedAt),
    createdAt: user.created_at,
  };
}

// Preveri, ali je e-poštni naslov na voljo za nov račun.
