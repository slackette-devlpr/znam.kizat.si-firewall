import { useState } from 'react';
import { ArrowRight, ArrowRightLeft, Check, RefreshCw, TextCursorInput, X } from 'lucide-react';
import { Sheet, useSheetClose, SHEET_CLOSE_MS } from '../../shared/components/Sheet.jsx';
import { cardTypeLabel } from '../../decks/components/CardTypeBadge.jsx';
import { cardCountLabel } from '../../shared/lib/utils.js';
import { playUiSound } from '../../shared/lib/sounds.js';
import { DEFAULT_DECK_COLOR } from '../../../../../shared/deckColors.js';

const LEVELS = [
  { id: 'poor', label: 'Ne znam', icon: X, match: (score) => score === 0 },
  { id: 'ok', label: 'Delno znam', icon: RefreshCw, match: (score) => score === 1 || score === 2 },
  { id: 'well', label: 'Obvladam', icon: Check, match: (score) => score === 3 },
];

const TYPES = [
  { id: 'oneway', Icon: ArrowRight },
  { id: 'twoway', Icon: ArrowRightLeft },
  { id: 'cloze', Icon: TextCursorInput },
];

export function PracticeChooser({ deck, onSelect, onClose }) {
  const [selected, setSelected] = useState(() => LEVELS.map((l) => l.id));
  const [selectedTypes, setSelectedTypes] = useState(() => TYPES.map((t) => t.id));
  const [count, setCount] = useState(deck.cards.length);

  const matchingCards = (levels, types) =>
    deck.cards.filter(
      (c) =>
        levels.some((l) => l.match(c.score ?? 0)) &&
        types.includes(c.type || 'oneway')
    );
  const matchedCount = matchingCards(
    LEVELS.filter((level) => selected.includes(level.id)),
    selectedTypes
  ).length;

  const value = matchedCount > 0 ? Math.min(count, matchedCount) : 0;

  const toggle = (id) => {
    const nextSelected = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id];
    const nextMatched = matchingCards(
      LEVELS.filter((level) => nextSelected.includes(level.id)),
      selectedTypes
    ).length;

    setSelected(nextSelected);
    // Če je bil izbran »ves obseg«, ostani pri »vsem obsegu« tudi po spremembi.
    setCount((cur) => (cur === matchedCount ? nextMatched : Math.min(cur, nextMatched)));
  };

  const toggleType = (id) => {
    const nextTypes = selectedTypes.includes(id)
      ? selectedTypes.filter((x) => x !== id)
      : [...selectedTypes, id];
    const nextMatched = matchingCards(
      LEVELS.filter((level) => selected.includes(level.id)),
      nextTypes
    ).length;

    setSelectedTypes(nextTypes);
    setCount((cur) => (cur === matchedCount ? nextMatched : Math.min(cur, nextMatched)));
  };

  const config = { levels: selected, types: selectedTypes, count: value };

  return (
    <Sheet
      title="Kako želiš vaditi?"
      onClose={onClose}
      dataDeckColor={deck.color || DEFAULT_DECK_COLOR}
      footer={
        <PracticeStartButton
          config={config}
          disabled={matchedCount === 0}
          onSelect={onSelect}
        />
      }
    >
      <PracticeSettings
        deck={deck}
        selected={selected}
        selectedTypes={selectedTypes}
        count={value}
        matchedCount={matchedCount}
        onToggle={toggle}
        onTypeToggle={toggleType}
        onCountChange={setCount}
      />
    </Sheet>
  );
}

function PracticeStartButton({ config, disabled, onSelect }) {
  const close = useSheetClose();

  const handleStart = () => {
    if (close) {
      close();
      window.setTimeout(() => onSelect(config), SHEET_CLOSE_MS);
    } else {
      onSelect(config);
    }
  };

  return (
    <button
      type="button"
      className="btn btn--primary btn--full"
      disabled={disabled}
      onClick={handleStart}
    >
      Začni vadbo
    </button>
  );
}

function PracticeSettings({
  deck,
  selected,
  selectedTypes,
  count,
  matchedCount,
  onToggle,
  onTypeToggle,
  onCountChange,
}) {
  const levelCounts = LEVELS.map((level) => ({
    ...level,
    n: deck.cards.filter((c) => level.match(c.score ?? 0)).length,
  }));

  const progress = matchedCount > 1 ? ((count - 1) / (matchedCount - 1)) * 100 : 0;

  return (
    <div className="practice-chooser">
      <div className="practice-chooser__group">
        <div>
          <p className="practice-chooser__label">Težavnostne skupine</p>
        </div>

        <div className="level-chips" role="group" aria-label="Ocena znanja">
          {levelCounts.map((level) => {
            const Icon = level.icon;
            const isSelected = selected.includes(level.id);
            return (
              <button
                key={level.id}
                type="button"
                className={`level-chip level-chip--${level.id}${isSelected ? ' level-chip--selected' : ''}`}
                aria-pressed={isSelected}
                onClick={() => onToggle(level.id)}
              >
                <Icon className="level-chip__icon" size={17} strokeWidth={2} aria-hidden="true" />
                <span className="level-chip__name">{level.label}</span>
                <span className="level-chip__count">{level.n}</span>
              </button>
            );
          })}
        </div>

        {(selected.length === 0 || selectedTypes.length === 0) && (
          <p className="practice-chooser__error">
            {selected.length === 0
              ? 'Izberi vsaj eno oceno znanja.'
              : 'Izberi vsaj eno vrsto kartice.'}
          </p>
        )}
      </div>

      <div className="practice-chooser__group">
        <p className="practice-chooser__label">Vrste kartic</p>
        <div className="card-type-filters" role="group" aria-label="Vrsta kartic">
          {TYPES.map(({ id, Icon }) => {
            const isSelected = selectedTypes.includes(id);
            const n = deck.cards.filter((card) => (card.type || 'oneway') === id).length;
            return (
              <button
                key={id}
                type="button"
                className={`card-type-filter${isSelected ? ' card-type-filter--selected' : ''}`}
                aria-pressed={isSelected}
                onClick={() => onTypeToggle(id)}
              >
                <Icon size={17} strokeWidth={2} aria-hidden="true" />
                <span className="card-type-filter__label">{cardTypeLabel(id)}</span>
                <span className="card-type-filter__count">{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="practice-chooser__group">
        <div className="practice-chooser__count-row">
          <label className="practice-chooser__label" htmlFor="practice-count">
            Število flashcardov
          </label>
          <span className="practice-chooser__count">{cardCountLabel(count)}</span>
        </div>

        <div
          className={`practice-range-wrap${matchedCount === 0 ? ' practice-range-wrap--disabled' : ''}`}
          style={{ '--progress': `${progress}%` }}
        >
          <div className="practice-range-track" aria-hidden="true" />
          <input
            id="practice-count"
            type="range"
            className="practice-range"
            min={matchedCount > 0 ? 1 : 0}
            max={matchedCount}
            step={1}
            value={count}
            disabled={matchedCount === 0}
            onChange={(e) => {
              playUiSound('slider');
              onCountChange(Number(e.target.value));
            }}
          />
        </div>
      </div>
    </div>
  );
}
