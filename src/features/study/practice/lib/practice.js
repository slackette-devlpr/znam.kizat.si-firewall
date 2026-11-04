import { shuffle } from '../../shared/lib/utils.js';

export const LEVEL_MATCHERS = {
  poor: (score) => score === 0,
  ok: (score) => score === 1 || score === 2,
  well: (score) => score === 3,
};

export function filterPracticeCards(cards, levels) {
  if (!Array.isArray(levels) || levels.length === 0) return [];
  return cards.filter((card) =>
    levels.some((level) => LEVEL_MATCHERS[level]?.((card.score ?? 0)))
  );
}

export function buildPracticeSelection(deck, config = {}) {
  if (!deck) {
    return { cards: [], empty: true };
  }

  const levels =
    Array.isArray(config.levels) && config.levels.length ? config.levels : ['poor', 'ok', 'well'];
  const types =
    Array.isArray(config.types) && config.types.length ? config.types : ['oneway', 'twoway', 'cloze'];

  const matched = filterPracticeCards(deck.cards || [], levels).filter((card) =>
    types.includes(card.type || 'oneway')
  );

  if (matched.length === 0) {
    return { cards: [], empty: true };
  }

  const count = Math.max(1, Math.min(config?.count ?? matched.length, matched.length));

  return {
    cards: shuffle(matched).slice(0, count),
    empty: false,
  };
}
