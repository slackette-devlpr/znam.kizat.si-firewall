import { ApiError, getUserByToken } from '../accounts/users.js';

export function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 12 * 1024 * 1024) {
        reject(new ApiError(413, 'Zahteva je prevelika.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new ApiError(400, 'Neveljaven JSON v zahtevi.'));
      }
    });
    req.on('error', reject);
  });
}

// Varnostne glave, ki jih dodamo vsem API odgovorom.
export function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cache-Control', 'no-store');
}

export function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  applySecurityHeaders(res);
  res.end(payload);
}

export function sendError(res, status, message, code) {
  const body = { error: message };
  if (code) body.code = code;
  sendJson(res, status, body);
}

// Pravi naslov odjemalca (tudi za Vercel, ki ga pošlje v x-forwarded-for).
export function clientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.length) return xff.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

// Sejni piškotek (HttpOnly, Secure, SameSite) — žeton ni dostopen JavaScriptu.
const SESSION_COOKIE = 'znam_session';
const SESSION_COOKIE_MAX_AGE = 14 * 24 * 60 * 60; // 14 dni v sekundah

export function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key) {
      // Poškodovan piškotek (napačno URL kodiran) ne sme podreti zahteve.
      try {
        out[key] = decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        out[key] = part.slice(idx + 1).trim();
      }
    }
  }
  return out;
}

export function requestIsSecure(req) {
  return req.headers['x-forwarded-proto'] === 'https' || req.socket?.encrypted === true;
}

// Osnovni naslov spletne aplikacije za povezave v e-pošti (npr. ponastavitev gesla).
// Prednost ima APP_URL. V razvoju (http) glava Origin pravilno pokaže na Vite dev
// strežnik (localhost:5173), ker glava Host kaže na API strežnik (localhost:8787).
// V produkciji (https) posrednik nastavi pravi gostitelj, zato uporabimo to glavo.
export function appBaseUrl(req) {
  const configured = String(process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  const secure = requestIsSecure(req);
  if (!secure) {
    const origin = String(req.headers.origin || '').trim().replace(/\/+$/, '');
    if (origin) return origin;
  }

  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  return `${secure ? 'https' : 'http'}://${host}`;
}

export function setSessionCookie(req, res, token) {
  const secure = requestIsSecure(req);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${SESSION_COOKIE_MAX_AGE}; SameSite=Lax${secure ? '; Secure' : ''}`
  );
}

export function clearSessionCookie(req, res) {
  const secure = requestIsSecure(req);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`
  );
}

export function getSessionToken(req) {
  const header = req.headers['authorization'] || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (match) return match[1];
  return parseCookies(req.headers['cookie'])[SESSION_COOKIE] || null;
}

export async function getAuthUser(req) {
  const token = getSessionToken(req);
  if (!token) return null;
  try {
    return await getUserByToken(token);
  } catch {
    return null;
  }
}

export function sendApiError(res, err) {
  const status = err instanceof ApiError ? err.status : 500;
  // Notranjih podrobnosti napak ne razkrivamo odjemalcu.
  const message =
    err instanceof ApiError ? err.message : 'Prišlo je do napake na strežniku.';
  if (status >= 500) console.error(err);
  sendError(res, status, message, err instanceof ApiError ? err.code : undefined);
}

// Normalizira in omeji niz vnosa na dovoljeno dolžino.
