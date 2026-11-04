import crypto from 'node:crypto';
import { getPool } from '../database/core.js';
import {
  ApiError,
  CODE_TTL_MS,
  MAX_CODE_ATTEMPTS,
  MAX_RESENDS,
  RESEND_COOLDOWN_MS,
  SESSION_TTL_MS,
  TOKEN_START,
  hashPassword,
  hashToken,
  hoursUntilNextTopUp,
  isValidSchoolEmail,
  makeCode,
  makeToken,
  normalizeEmail,
} from './core.js';
import { validatePassword } from './passwords.js';

export async function ensureEmailAvailable(email) {
  const normalized = normalizeEmail(email);
  if (!isValidSchoolEmail(normalized)) {
    throw new ApiError(
      400,
      'Ta e-poštni naslov ni iz podprte šole.',
      'school_not_allowed'
    );
  }
  const black = await getPool().query(
    'SELECT 1 FROM blacklisted_emails WHERE email = $1',
    [normalized]
  );
  if (black.rows.length > 0) {
    throw new ApiError(
      403,
      'S tem e-poštnim naslovom ni več mogoče ustvariti novega računa, ker je bil izbrisan.'
    );
  }
  const existing = await getPool().query('SELECT 1 FROM users WHERE email = $1', [normalized]);
  if (existing.rows.length > 0) {
    throw new ApiError(409, 'Račun s tem e-poštnim naslovom že obstaja. Prijavi se.');
  }
  return normalized;
}

// 1. Registracija: ustvari kodo in jo vrne (pošiljanje opravi usmerjevalnik).
// Ponovno pošiljanje je omejeno: največ MAX_RESENDS-krat in z vsaj
// RESEND_COOLDOWN_MS premora med pošiljanji.
export async function createVerificationCode(email) {
  const normalized = await ensureEmailAvailable(email);
  const code = makeCode();
  const now = Date.now();

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT send_count, created_at, expires_at FROM verification_codes WHERE email = $1 FOR UPDATE',
      [normalized]
    );

    if (rows.length > 0) {
      const sent = Number(rows[0].send_count);
      const lastSent = Number(rows[0].created_at);
      const expired = now > Number(rows[0].expires_at);

      // Omejitve veljajo le, dokler koda še velja.
      if (!expired) {
        if (sent >= 1 + MAX_RESENDS) {
          throw new ApiError(
            429,
            'Dosegli ste največje število ponovnih pošiljanj kode. Počakaj, da koda poteče, in poskusi znova.'
          );
        }
        if (now - lastSent < RESEND_COOLDOWN_MS) {
          const wait = Math.ceil((RESEND_COOLDOWN_MS - (now - lastSent)) / 1000);
          throw new ApiError(429, `Počakaj še ${wait} s, preden ponovno pošlješ kodo.`);
        }
      }

      // Če je koda že potekla, se števec ponastavi; sicer se poveča.
      const nextCount = expired ? 1 : sent + 1;
      await client.query(
        `UPDATE verification_codes
            SET code = $2, expires_at = $3, attempts = 0, verified = FALSE,
                created_at = $4, send_count = $5,
                registration_token_hash = NULL, registration_token_expires_at = NULL
          WHERE email = $1`,
        [normalized, code, now + CODE_TTL_MS, now, nextCount]
      );
    } else {
      await client.query(
        `INSERT INTO verification_codes (email, code, expires_at, attempts, verified, created_at, send_count)
         VALUES ($1, $2, $3, 0, FALSE, $4, 1)`,
        [normalized, code, now + CODE_TTL_MS, now]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return { email: normalized, code };
}

// 2. Potrdi kodo.
export async function verifyCode(email, code) {
  const normalized = normalizeEmail(email);
  const client = await getPool().connect();
  let error;
  let registrationToken;
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'SELECT code, expires_at, attempts FROM verification_codes WHERE email = $1 FOR UPDATE',
      [normalized]
    );
    if (rows.length === 0) {
      error = new ApiError(404, 'Najprej zahtevaj kodo za registracijo.');
    } else {
      const row = rows[0];
      if (Date.now() > Number(row.expires_at)) {
        await client.query('DELETE FROM verification_codes WHERE email = $1', [normalized]);
        error = new ApiError(410, 'Koda je potekla. Zahtevaj novo kodo.');
      } else if (Number(row.attempts) >= MAX_CODE_ATTEMPTS) {
        await client.query('DELETE FROM verification_codes WHERE email = $1', [normalized]);
        error = new ApiError(429, 'Preveč napačnih poskusov. Zahtevaj novo kodo.');
      } else {
        const given = Buffer.from(String(code || '').padStart(6, '0'));
        const expected = Buffer.from(String(row.code));
        if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
          await client.query(
            'UPDATE verification_codes SET attempts = attempts + 1 WHERE email = $1',
            [normalized]
          );
          error = new ApiError(401, 'Napačna koda. Poskusi znova.');
        } else {
          registrationToken = makeToken();
          await client.query(
            `UPDATE verification_codes
                SET verified = TRUE, attempts = 0, registration_token_hash = $2,
                    registration_token_expires_at = expires_at
              WHERE email = $1`,
            [normalized, hashToken(registrationToken)]
          );
        }
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  if (error) throw error;
  return { email: normalized, registrationToken };
}

// 3. Nastavi geslo in dokončaj registracijo.
export async function completeRegistration(registrationToken, password) {
  if (typeof registrationToken !== 'string' || registrationToken.length !== 64) {
    throw new ApiError(400, 'Najprej potrdi svoj e-poštni naslov s kodo.');
  }
  validatePassword(password);
  const p = getPool();
  const client = await p.connect();
  const token = makeToken();
  const now = Date.now();
  let user;
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT email, verified, registration_token_expires_at
         FROM verification_codes
        WHERE registration_token_hash = $1
        FOR UPDATE`,
      [hashToken(registrationToken)]
    );
    if (rows.length === 0 || !rows[0].verified) {
      throw new ApiError(400, 'Najprej potrdi svoj e-poštni naslov s kodo.');
    }
    if (Date.now() > Number(rows[0].registration_token_expires_at)) {
      await client.query('DELETE FROM verification_codes WHERE email = $1', [rows[0].email]);
      throw new ApiError(410, 'Koda je potekla. Začni registracijo znova.');
    }
    const normalized = rows[0].email;
    const existing = await client.query('SELECT 1 FROM users WHERE email = $1', [normalized]);
    if (existing.rows.length > 0) {
      throw new ApiError(409, 'Račun s tem e-poštnim naslovom že obstaja. Prijavi se.');
    }
    const blacklisted = await client.query(
      'SELECT 1 FROM blacklisted_emails WHERE email = $1',
      [normalized]
    );
    if (blacklisted.rows.length > 0) {
      throw new ApiError(403, 'S tem e-poštnim naslovom ni več mogoče ustvariti novega računa.');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    const id = crypto.randomUUID();
    await client.query(
      `INSERT INTO users (id, email, password_hash, password_salt, tokens, tokens_updated_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, normalized, hash, salt, TOKEN_START, now, now]
    );
    await client.query('DELETE FROM verification_codes WHERE email = $1', [normalized]);
    await client.query(
      'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ($1, $2, $3, $4)',
      [hashToken(token), id, now, now + SESSION_TTL_MS]
    );
    await client.query('COMMIT');
    user = {
      email: normalized,
      tokens: TOKEN_START,
      nextTopUpHours: hoursUntilNextTopUp(now),
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  return {
    token,
    user,
  };
}
