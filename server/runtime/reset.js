// Popolnoma ponastavi bazo: izbriše vse tabele in jih ustvari na novo (prazne).
// Uporaba: node server/runtime/reset.js
import pg from 'pg';
import { initDb } from '../database/db.js';

try {
  process.loadEnvFile();
} catch {
  // .env ne obstaja — uporabi že nastavljene spremenljivke okolja.
}

const { Pool } = pg;

function isLocalUrl(url) {
  return /localhost|127\.0\.0\.1|\.local\b/i.test(url);
}

const url = process.env.DATABASE_URL || '';
if (!url) {
  console.error('Manjka DATABASE_URL.');
  process.exit(1);
}

const pool = new Pool({
  connectionString: url,
  ssl: isLocalUrl(url) ? false : { rejectUnauthorized: true },
});

// Vrstni red je pomemben: najprej odvisne tabele, nato starševske.
const DROP_ORDER = [
  'messages',
  'chats',
  'cards',
  'decks',
  'sessions',
  'verification_codes',
  'blacklisted_emails',
  'password_reset_tokens',
  'rate_limits',
  'users',
];

try {
  for (const table of DROP_ORDER) {
    await pool.query(`DROP TABLE IF EXISTS ${table} CASCADE`);
    console.log(`Izbrisana tabela: ${table}`);
  }
  console.log('Ustvarjam prazne tabele …');
  await initDb();
  console.log('Baza je ponastavljena in prazna.');
} catch (err) {
  console.error('Napaka pri ponastavitvi:', err);
  process.exit(1);
} finally {
  await pool.end();
}
