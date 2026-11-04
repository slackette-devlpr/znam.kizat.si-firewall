import { MoreVertical, Play } from 'lucide-react';
import { ProgressBar } from '../../practice/components/ProgressBar.jsx';
import { deckProgress } from '../../shared/content.js';
import { cardCountLabel } from '../../shared/lib/utils.js';
import { DEFAULT_DECK_COLOR } from '../../../../../shared/deckColors.js';

export function DeckCard({ deck, onClick, onOptions, onPractice, skeleton = false }) {
  const p = deckProgress(deck);
  const countLabel = cardCountLabel(deck.cards.length);

  return (
    <div className="deckcard" data-deck-color={deck.color || DEFAULT_DECK_COLOR}>
      <div
        className="deckcard__hit"
        role={skeleton ? undefined : 'button'}
        tabIndex={skeleton ? undefined : 0}
        aria-hidden={skeleton ? true : undefined}
        onClick={skeleton ? undefined : onClick}
        onKeyDown={
          skeleton
            ? undefined
            : (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
        }
      >
        <div className="deckcard__title">
          <span className={`deckcard__dot${skeleton ? ' skeleton' : ''}`} aria-hidden="true" />
          <h3 className="deckcard__name">
            {skeleton && !deck.name ? (
              <span className="skeleton app-loading__name" />
            ) : (
              deck.name
            )}
          </h3>
        </div>
        <p className="deckcard__meta">
          {skeleton ? (
            <span className="skeleton app-loading__meta" />
          ) : (
            countLabel
          )}
        </p>
      </div>

      {(onOptions || skeleton) && (
        <button
          type="button"
          className="icon-btn icon-btn--small deckcard__options"
          onClick={skeleton ? undefined : onOptions}
          disabled={skeleton}
          aria-label={skeleton ? undefined : `Možnosti za ${deck.name}`}
          aria-hidden={skeleton ? true : undefined}
        >
          <MoreVertical
            className={skeleton ? 'skeleton-icon' : undefined}
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>
      )}

      <div className="deckcard__footer">
        <div className="deckcard__progress">
          <ProgressBar
            value={skeleton ? 0 : p.percent}
            className={skeleton ? 'app-loading__bar' : undefined}
          />
          <span className="deckcard__fraction">
            {skeleton ? (
              <span className="skeleton--text" aria-hidden="true">67 %</span>
            ) : (
              `${p.percent} %`
            )}
          </span>
        </div>
        {(onPractice || skeleton) && (
          <button
            type="button"
            className={`btn btn--primary btn--sm${skeleton ? ' app-loading__play' : ''}`}
            onClick={skeleton ? undefined : () => onPractice(deck)}
            disabled={skeleton}
            aria-hidden={skeleton ? true : undefined}
          >
            <Play
              className={skeleton ? 'skeleton-icon' : undefined}
              size={18}
              strokeWidth={2}
              aria-hidden="true"
            />
            Vadi
          </button>
        )}
      </div>
    </div>
  );
}
