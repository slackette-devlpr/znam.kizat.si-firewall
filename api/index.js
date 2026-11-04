// Vercel serverless funkcija (catch-all za /api/* prek rewrites v vercel.json).
// Opomba: ime datoteke je index.js (ne [...path].js), ker je catch-all [...path]
// Next.js konvencija; pri navadnih Vercel funkcijah (Vite) ne ujame gnezdenih poti.
import { handleApi } from '../server/api/handle.js';

// Daljši čas izvajanja za počasne AI klice (tutor, slike).
export const config = { maxDuration: 60 };

export default function handler(req, res) {
  return handleApi(req, res);
}
