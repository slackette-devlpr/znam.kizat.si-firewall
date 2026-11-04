// Paleta barv za komplete. Barve so usklajene s preostalim videzom aplikacije
// (poudarek, uspeh in grafi iz src/styles/tokens.css), zato delujejo tako v
// svetlem kot v temnem načinu.

export const DECK_COLORS = [
  { id: 'blue', label: 'Modra' },
  { id: 'teal', label: 'Turkizna' },
  { id: 'green', label: 'Zelena' },
  { id: 'cyan', label: 'Cian' },
  { id: 'purple', label: 'Vijolična' },
  { id: 'rose', label: 'Roza' },
  { id: 'coral', label: 'Koralna' },
  { id: 'amber', label: 'Jantarna' },
];

const DECK_COLOR_IDS = new Set(DECK_COLORS.map((c) => c.id));

export const DEFAULT_DECK_COLOR = 'blue';

export function isDeckColor(id) {
  return DECK_COLOR_IDS.has(id);
}

export function randomDeckColor() {
  return DECK_COLORS[Math.floor(Math.random() * DECK_COLORS.length)].id;
}

// Izbere barvo, ki je ne uporablja še noben komplet. Če so vse barve zasedene,
// vrne naključno barvo (komplet pa še vedno dobi veljavno barvo).
export function pickUnusedDeckColor(usedColors = []) {
  const used = new Set(Array.isArray(usedColors) ? usedColors : []);
  const available = DECK_COLORS.map((c) => c.id).filter((id) => !used.has(id));
  if (available.length === 0) return randomDeckColor();
  return available[Math.floor(Math.random() * available.length)];
}
