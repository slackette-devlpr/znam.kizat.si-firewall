import { useState } from 'react';
import { Pencil, Trash2, Share2, RotateCcw, Check } from 'lucide-react';
import { Sheet, SheetAction } from '../../shared/components/Sheet.jsx';
import { DEFAULT_DECK_COLOR, DECK_COLORS } from '../../../../../shared/deckColors.js';

export function DeckOptionsSheet({ deck, onRename, onDelete, onShare, onReset, onChangeColor, onClose }) {
  const [color, setColor] = useState(deck.color || DEFAULT_DECK_COLOR);

  return (
    <Sheet title={deck.name} onClose={onClose}>
      <div className="optionsmenu">
        <div className="deckcolor" role="group" aria-label="Barva kompleta">
          <span className="deckcolor__label">Barva</span>
          <div className="deckcolor__grid">
            {DECK_COLORS.map((c) => {
              const selected = c.id === color;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`deckcolor__swatch${selected ? ' deckcolor__swatch--selected' : ''}`}
                  data-deck-color={c.id}
                  aria-label={c.label}
                  aria-pressed={selected}
                  title={c.label}
                  onClick={() => {
                    setColor(c.id);
                    onChangeColor?.(c.id);
                  }}
                >
                  {selected && <Check size={16} strokeWidth={3} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
        <SheetAction
          className="optionsmenu__item"
          onAction={onShare}
        >
          <Share2 size={24} strokeWidth={1.75} aria-hidden="true" />
          <span>Deli z sošolci</span>
        </SheetAction>
        <SheetAction
          className="optionsmenu__item"
          onAction={onRename}
        >
          <Pencil size={24} strokeWidth={1.75} aria-hidden="true" />
          <span>Preimenuj</span>
        </SheetAction>
        <SheetAction
          className="optionsmenu__item"
          onAction={onReset}
        >
          <RotateCcw size={24} strokeWidth={1.75} aria-hidden="true" />
          <span>Ponastavi napredek</span>
        </SheetAction>
        <SheetAction
          className="optionsmenu__item optionsmenu__item--danger"
          onAction={onDelete}
        >
          <Trash2 size={24} strokeWidth={1.75} aria-hidden="true" />
          <span>Izbriši komplet</span>
        </SheetAction>
      </div>
    </Sheet>
  );
}
