import { ApiError } from '../accounts/users.js';
import { isDeckColor } from '../../shared/deckColors.js';

export const MAX_DECK_NAME = 100;
export const MAX_CARD_TEXT = 4000;
export const MAX_CHAT_TITLE = 100;
export const MAX_MESSAGE_TEXT = 20000;
export const MAX_IMAGE_CHARS = 8_000_000;
export const MAX_AI_INPUT_CHARS = 16000; // skupna dolžina vhoda v model (zgodovina)
const CARD_TYPES = new Set(['oneway', 'twoway', 'cloze']);

export function cleanText(value, maxLen) {
  return typeof value === 'string' ? value.slice(0, maxLen) : '';
}

// Omeji identifikatorje (id), ki jih pošlje odjemalec, na varno dolžino.
export function cleanId(value) {
  return typeof value === 'string' ? value.slice(0, 64) : '';
}

// Preveri in normalizira barvo kompleta (ena od barv v shared/deckColors.js).
export function cleanDeckColor(value) {
  const id = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return isDeckColor(id) ? id : '';
}

export function cleanCardInput(card) {
  const type = card?.type == null ? 'oneway' : card.type;
  if (!CARD_TYPES.has(type)) throw new ApiError(400, 'Neveljavna vrsta flashcarda.');

  const front = cleanText(card?.front, MAX_CARD_TEXT);
  const back = cleanText(card?.back, MAX_CARD_TEXT);
  if (type === 'cloze' && (!back || front.split(back).length !== 2)) {
    throw new ApiError(400, 'Odgovor pri kartici »Dopolni« mora biti v stavku natanko enkrat.');
  }

  return {
    id: cleanId(card?.id),
    front,
    back,
    type,
    score: card?.score != null ? card.score : 0,
  };
}

// Sestavi vhod za model iz zgodovine pogovora, pri čemer omeji skupno dolžino
// (novejša sporočila imajo prednost), da ne presežemo konteksta modela.
export function buildAiInput(messages) {
  const mapped = messages.map((m) => ({
    role: m.role,
    text: m.text || '',
    image: m.image || null,
  }));
  let total = 0;
  const kept = [];
  for (let i = mapped.length - 1; i >= 0; i--) {
    const m = mapped[i];
    const len = m.text.length + (m.image ? m.image.length : 0);
    if (kept.length > 0 && total + len > MAX_AI_INPUT_CHARS) break;
    kept.unshift(m);
    total += len;
  }
  return kept;
}

// Pretočni odgovor za Tutorja (NDJSON: en dogodek na vrstico) s shranjevanjem
// sporočil v bazo, tako da ima vsak uporabnik svojo zgodovino pogovorov.
