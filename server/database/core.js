// Podatkovna plast: PostgreSQL (pg) za komplete, flashcarde in pogovore.
import pg from 'pg';
import { DEFAULT_DECK_COLOR } from '../../shared/deckColors.js';

const { Pool } = pg;

let pool = null;

function isLocalUrl(url) {
  return /localhost|127\.0\.0\.1|\.local\b/i.test(url);
}

export function getPool() {
  if (!pool) {
    const url = process.env.DATABASE_URL || '';
    if (!url) {
      throw new Error('Manjka DATABASE_URL. Dodaj ga v datoteko .env.');
    }
    pool = new Pool({
      connectionString: url,
      // Gostovane baze (Neon/Supabase/Vercel) zahtevajo SSL s preverjenim
      // certifikatom; lokalna baza pa običajno ne.
      ssl: isLocalUrl(url) ? false : { rejectUnauthorized: true },
    });
  }
  return pool;
}

let readyPromise = null;

export function initDb() {
  if (!readyPromise) {
    readyPromise = (async () => {
      const p = getPool();

      // Uporabniki morajo obstajati pred tabelami, ki se nanje sklicujejo.
      await p.query(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          password_salt TEXT NOT NULL,
          tokens INTEGER NOT NULL DEFAULT 40,
          tokens_updated_at BIGINT NOT NULL,
          created_at BIGINT NOT NULL
        )
      `);
      await p.query(`
        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at BIGINT NOT NULL,
          expires_at BIGINT NOT NULL
        )
      `);
      await p.query(`
        CREATE TABLE IF NOT EXISTS password_reset_tokens (
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at BIGINT NOT NULL,
          expires_at BIGINT NOT NULL
        )
      `);
      await p.query(`
        CREATE TABLE IF NOT EXISTS decks (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          practised INTEGER NOT NULL DEFAULT 0,
          color TEXT DEFAULT 'blue',
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL DEFAULT 0
        )
      `);
      await p.query('ALTER TABLE decks ADD COLUMN IF NOT EXISTS updated_at BIGINT NOT NULL DEFAULT 0');
      await p.query('ALTER TABLE decks ADD COLUMN IF NOT EXISTS color TEXT');
      await p.query(
        "UPDATE decks SET color = (ARRAY['blue','teal','green','cyan','purple','rose','coral','amber'])[floor(random() * 8 + 1)::int] WHERE color IS NULL"
      );
      await p.query("ALTER TABLE decks ALTER COLUMN color SET DEFAULT 'blue'");
      await p.query('UPDATE decks SET updated_at = created_at WHERE updated_at = 0');
      await p.query(`
        CREATE TABLE IF NOT EXISTS cards (
          id TEXT PRIMARY KEY,
          deck_id TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
          front TEXT NOT NULL,
          back TEXT NOT NULL,
          type TEXT NOT NULL DEFAULT 'oneway',
          score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 3),
          position INTEGER NOT NULL DEFAULT 0
        )
      `);
      await p.query(
        "ALTER TABLE cards ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'oneway'"
      );
      await p.query(`
        CREATE TABLE IF NOT EXISTS chats (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL
        )
      `);
      await p.query(`
        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY,
          chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          text TEXT NOT NULL DEFAULT '',
          image TEXT,
          reasoning TEXT,
          position INTEGER NOT NULL DEFAULT 0,
          created_at BIGINT NOT NULL
        )
      `);
      await p.query(`
        CREATE TABLE IF NOT EXISTS verification_codes (
          email TEXT PRIMARY KEY,
          code TEXT NOT NULL,
          expires_at BIGINT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          verified BOOLEAN NOT NULL DEFAULT FALSE,
          created_at BIGINT NOT NULL,
          send_count INTEGER NOT NULL DEFAULT 1
        )
      `);
      await p.query(`
        CREATE TABLE IF NOT EXISTS blacklisted_emails (
          email TEXT PRIMARY KEY,
          deleted_at BIGINT NOT NULL
        )
      `);
      await p.query(`
        CREATE TABLE IF NOT EXISTS rate_limits (
          key TEXT PRIMARY KEY,
          window_start BIGINT NOT NULL,
          count INTEGER NOT NULL DEFAULT 0
        )
      `);
      await p.query(`
        CREATE TABLE IF NOT EXISTS share_requests (
          id TEXT PRIMARY KEY,
          deck_id TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
          from_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          to_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'pending',
          created_at BIGINT NOT NULL
        )
      `);

      await p.query('CREATE INDEX IF NOT EXISTS idx_decks_user ON decks(user_id)');
      await p.query('CREATE INDEX IF NOT EXISTS idx_cards_deck ON cards(deck_id)');
      await p.query('CREATE INDEX IF NOT EXISTS idx_chats_user ON chats(user_id)');
      await p.query('CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id)');
      await p.query('CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)');
      await p.query('CREATE INDEX IF NOT EXISTS idx_share_requests_to ON share_requests(to_user_id)');

      // Za obstoječe baze: doda stolpec send_count, če še ne obstaja.
      await p.query(
        'ALTER TABLE verification_codes ADD COLUMN IF NOT EXISTS send_count INTEGER NOT NULL DEFAULT 1'
      );
      await p.query(
        'ALTER TABLE verification_codes ADD COLUMN IF NOT EXISTS registration_token_hash TEXT'
      );
      await p.query(
        'ALTER TABLE verification_codes ADD COLUMN IF NOT EXISTS registration_token_expires_at BIGINT'
      );
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

export async function fetchCards(deckId) {
  const { rows } = await getPool().query(
    'SELECT id, front, back, type, score FROM cards WHERE deck_id = $1 ORDER BY position, id',
    [deckId]
  );
  return rows.map((r) => ({
    id: r.id,
    front: r.front,
    back: r.back,
    type: r.type || 'oneway',
    score: r.score,
  }));
}

export function mapDeck(row, cards) {
  return {
    id: row.id,
    name: row.name,
    practised: row.practised,
    color: row.color || DEFAULT_DECK_COLOR,
    updatedAt: Number(row.updated_at ?? row.created_at ?? 0),
    cards,
  };
}

// Komplet pripada uporabniku; sicer vrne null (prepreči dostop do tujih podatkov).
export async function ownedDeck(userId, deckId) {
  const { rows } = await getPool().query(
    'SELECT id, name, practised, color, created_at, updated_at FROM decks WHERE id = $1 AND user_id = $2',
    [deckId, userId]
  );
  return rows.length ? rows[0] : null;
}

// Flashcard pripada uporabniku prek njegovega kompleta.
export async function ownedCard(userId, cardId) {
  const { rows } = await getPool().query(
    `SELECT c.id, c.deck_id, c.front, c.back, c.type, c.score
       FROM cards c JOIN decks d ON d.id = c.deck_id
      WHERE c.id = $1 AND d.user_id = $2`,
    [cardId, userId]
  );
  return rows.length ? rows[0] : null;
}
