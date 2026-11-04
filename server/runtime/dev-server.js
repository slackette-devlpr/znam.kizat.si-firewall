// Lokalni razvojni strežnik za API (npm run dev:api).
// V produkciji (Vercel) namesto tega teče api/[...path].js.
import http from 'node:http';
import { handleApi } from '../api/handle.js';

// Naloži .env, da Node vidi DATABASE_URL (Vite to naredi sam, Node pa ne).
try {
  process.loadEnvFile();
} catch {
  // .env ne obstaja — preskoči.
}

const PORT = Number(process.env.PORT || 8787);

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res);
    return;
  }
  res.statusCode = 404;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ error: 'Ni najdeno.' }));
});

server.listen(PORT, () => {
  console.log(`API strežnik posluša na http://localhost:${PORT}`);
});
