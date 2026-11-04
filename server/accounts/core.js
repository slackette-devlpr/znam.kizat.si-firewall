// Uporabniki, prijave, potrditvene kode in AI krediti.
import crypto from 'node:crypto';

// Omejitve sistema kreditov (usklajeno z besedilom v nastavitvah).
export const TOKEN_START = 40;
export const TOKEN_CAP = 40;
export const TOKEN_DAILY = 6;
export const TUTOR_COST = 1;
export const EXTRACT_COST = 2;

export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const CODE_TTL_MS = 10 * 60 * 1000; // 10 minut
export const MAX_CODE_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 20 * 1000; // 20 sekund med ponovnimi pošiljanji
export const MAX_RESENDS = 2; // največ 2 ponovni pošiljanji (skupaj 3 kode)
export const SESSION_TTL_MS = 14 * DAY_MS; // kratkoživa seja (14 dni)
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minut za povezavo za ponastavitev
export const MIN_PASSWORD_LENGTH = 8;
// Privzeta dovoljena domena, če ALLOWED_EMAIL_DOMAINS ni nastavljena.
export const DEFAULT_ALLOWED_EMAIL_DOMAINS = '@gimb.org';

// Napaka s statusno kodo, ki jo usmerjevalnik vrne uporabniku.
export class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function normalizeEmail(email) {
  let normalized = String(email || '').trim().toLowerCase();
  // Dijaška poddomena (npr. @dijaki.gimb.org) je vzdevek za glavno šolsko
  // domeno (@gimb.org). Obe obliki shranimo in iščemo pod isto (glavno) domeno,
  // tako da se študentski račun shrani in prijavi pod @gimb.org.
  const at = normalized.lastIndexOf('@');
  if (at !== -1) {
    const local = normalized.slice(0, at);
    let domain = normalized.slice(at + 1);
    if (domain.startsWith('dijaki.')) {
      domain = domain.slice('dijaki.'.length);
      normalized = `${local}@${domain}`;
    }
  }
  return normalized;
}

// Seznam dovoljenih e-poštnih domen za ustvarjanje računa. Bere se iz okoljske
// spremenljivke ALLOWED_EMAIL_DOMAINS (ena domena ali seznam, ločen z vejico).
export function getAllowedEmailDomains() {
  const raw = process.env.ALLOWED_EMAIL_DOMAINS || DEFAULT_ALLOWED_EMAIL_DOMAINS;
  return raw
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean)
    .map((d) => (d.startsWith('@') ? d : `@${d}`));
}

export function isValidSchoolEmail(email) {
  const normalized = normalizeEmail(email);
  return getAllowedEmailDomains().some((domain) => normalized.endsWith(domain));
}

// scrypt je pomnilniško zahtevna KDF, ki jo priporoča OWASP (enak varnostni
// razred kot argon2/bcrypt). Uporablja naključno sol in 64-bajtni izhod,
// primerjava pa poteka s timingSafeEqual.
export function hashPassword(password, salt) {
  return crypto
    .scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 })
    .toString('hex');
}

export function verifyPassword(password, salt, expectedHash) {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function makeCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

export function makeToken() {
  return crypto.randomBytes(32).toString('hex');
}

// V bazo shranimo samo zgoščeno vrednost žetona (SHA-256), da ob morebitnem
// uhajanju baze napadalec ne dobi uporabnih sejnih žetonov.
export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

// Dnevno polnjenje: za vsak pretekel polni dan prištej 6 kreditov, največ do 40.
// Sidro (updatedAt) premaknemo samo za cele dneve, da ostane preostanek dneva ohranjen.
export function dailyTopUp(tokens, updatedAt) {
  const now = Date.now();
  const anchor = Number(updatedAt || now);
  const elapsedDays = Math.floor((now - anchor) / DAY_MS);
  if (elapsedDays <= 0) return { tokens: Number(tokens), updatedAt: anchor };
  return {
    tokens: Math.min(TOKEN_CAP, Number(tokens) + elapsedDays * TOKEN_DAILY),
    updatedAt: anchor + elapsedDays * DAY_MS,
  };
}

// V koliko urah bo prišlo naslednje dnevno polnjenje (+6 kreditov).
export function hoursUntilNextTopUp(updatedAt) {
  const now = Date.now();
  const anchor = Number(updatedAt || now);
  const elapsedDays = Math.floor((now - anchor) / DAY_MS);
  const next = anchor + (elapsedDays + 1) * DAY_MS;
  return Math.max(0, Math.ceil((next - now) / HOUR_MS));
}

// Ustvari novo prijavo in vrne žeton.
