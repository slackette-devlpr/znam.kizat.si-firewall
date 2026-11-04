// Skupne pomožne funkcije aplikacije.

// Število elementov, ki naj jih skelet prikaže, si zapomnimo med obiski.
const MAX_SKELETON_ITEMS = 30;

export function readSkeletonCount(key, fallback = 4) {
  try {
    const raw = localStorage.getItem(key);
    if (raw != null) {
      const n = parseInt(raw, 10);
      if (Number.isInteger(n) && n >= 0) return Math.min(n, MAX_SKELETON_ITEMS);
    }
  } catch {
    /* ignore */
  }
  return fallback;
}

export function writeSkeletonCount(key, count) {
  if (!Number.isInteger(count) || count < 0) return;
  try {
    localStorage.setItem(key, String(count));
  } catch {
    /* ignore */
  }
}

export function makeId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function cardCountLabel(count) {
  const word = count === 1 ? 'flashcard' : count === 2 ? 'flashcarda' : 'flashcardov';
  return `${count} ${word}`;
}

export function hoursLabel(n) {
  if (typeof n !== 'number' || n <= 0) return 'čez manj kot 1 uro';
  const d = n % 100;
  if (d === 1) return 'čez 1 uro';
  if (d === 2) return `čez ${n} uri`;
  if (d === 3 || d === 4) return `čez ${n} ure`;
  return `čez ${n} ur`;
}

// Naključno premeša seznam (Fisher–Yates) in vrne novo polje.
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
