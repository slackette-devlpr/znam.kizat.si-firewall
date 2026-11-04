import { useEffect, useRef, useState } from 'react';
import { Plus, MoreVertical, Pencil, Trash2, ArrowRightLeft, Layers, Search, Play, ChevronLeft, Check, RefreshCw, X } from 'lucide-react';
import { ProgressRing } from '../../practice/components/ProgressRing.jsx';
import { Sheet, SheetAction } from '../../shared/components/Sheet.jsx';
import { Dialog } from '../../shared/components/Dialog.jsx';
import { CardForm } from '../components/CardForm.jsx';
import { AddCardSheet } from '../components/AddCardSheet.jsx';
import { DeckNameSheet } from '../components/DeckNameSheet.jsx';
import { DeckOptionsSheet } from '../components/DeckOptionsSheet.jsx';
import { ShareDeckSheet } from '../components/ShareDeckSheet.jsx';
import { CardTypeBadge, cardTypeLabel } from '../components/CardTypeBadge.jsx';
import { deckProgress } from '../../shared/content.js';
import { cardCountLabel } from '../../shared/lib/utils.js';
import { playUiSound } from '../../shared/lib/sounds.js';
import { DEFAULT_DECK_COLOR } from '../../../../../shared/deckColors.js';

const CARD_STATUS = {
  well: { label: 'Obvladam', icon: Check, cls: 'well' },
  ok: { label: 'Delno znam', icon: RefreshCw, cls: 'ok' },
  poor: { label: 'Ne znam', icon: X, cls: 'poor' },
};

const DECK_FILTERS = [
  { id: 'all', label: 'Vsi' },
  { id: 'well', label: 'Obvladam' },
  { id: 'ok', label: 'Delno znam' },
  { id: 'poor', label: 'Ne znam' },
];

function cardStatus(score) {
  if (score === 3) return CARD_STATUS.well;
  if (score === 1 || score === 2) return CARD_STATUS.ok;
  return CARD_STATUS.poor;
}

function ClozePreview({ sentence, answer, reveal = false }) {
  const index = sentence.indexOf(answer);
  if (index === -1) return sentence;

  return (
    <>
      {sentence.slice(0, index)}
      {reveal ? (
        <mark className="flashcard-preview__answer">{answer}</mark>
      ) : (
        <span className="flashcard-preview__blank" aria-label="skriti odgovor">
          {answer.replace(/[^\s]/g, '\u00a0')}
        </span>
      )}
      {sentence.slice(index + answer.length)}
    </>
  );
}

export function DeckDetailPage({
  deck,
  decks,
  onBack,
  onRenameDeck,
  onSetDeckColor,
  onDeleteDeck,
  onAddCard,
  onAddCards,
  onEditCard,
  onDeleteCard,
  onMoveCard,
  onPractice,
  onResetProgress,
  onToast,
  onTokensChange,
  tokens,
  nextTopUpHours,
}) {
  const p = deckProgress(deck);

  const [adding, setAdding] = useState(false);
  const [deckOptions, setDeckOptions] = useState(false);
  const [deleteRequested, setDeleteRequested] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [resetRequested, setResetRequested] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [cardMenu, setCardMenu] = useState(null);
  const [previewCard, setPreviewCard] = useState(null);
  const [previewFlipped, setPreviewFlipped] = useState(false);
  const [editing, setEditing] = useState(null);
  const [moving, setMoving] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const filterRef = useRef(null);
  const [filterFade, setFilterFade] = useState({ start: false, end: false });

  const otherDecks = decks.filter((d) => d.id !== deck.id);

  const q = query.trim().toLowerCase();
  const counts = {
    all: p.total,
    well: p.well,
    ok: p.ok,
    poor: p.poor,
  };
  const availableFilters = DECK_FILTERS.filter((f) => counts[f.id] > 0);
  const activeFilter = availableFilters.some((f) => f.id === filter) ? filter : 'all';

  const visibleCards = deck.cards.filter((c) => {
    const matchesQuery = !q || c.front.toLowerCase().includes(q) || c.back.toLowerCase().includes(q);
    const matchesFilter = activeFilter === 'all' || cardStatus(c.score).cls === activeFilter;
    return matchesQuery && matchesFilter;
  });

  const clearFilters = () => {
    setQuery('');
    setFilter('all');
  };

  useEffect(() => {
    const el = filterRef.current;
    if (!el) return;
    const update = () => {
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      setFilterFade({
        start: el.scrollLeft > 1,
        end: el.scrollLeft < maxScroll - 1,
      });
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [deck.cards.length, p.well, p.ok, p.poor]);

  return (
    <div className="page page-deck" data-deck-color={deck.color || DEFAULT_DECK_COLOR}>
      <section className="deck-hero" data-deck-color={deck.color || DEFAULT_DECK_COLOR} aria-label={`Povzetek kompleta ${deck.name}`}>
        <div className="deck-hero__header">
          <div className="deck-hero__heading">
            <button
              type="button"
              className="icon-btn icon-btn--small deck-hero__back"
              onClick={onBack}
              aria-label="Nazaj"
            >
              <ChevronLeft size={28} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <div className="deck-hero__title">
              <h1 className="deck-hero__name">{deck.name}</h1>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn deck-hero__options"
            onClick={() => setDeckOptions(true)}
            aria-label="Možnosti kompleta"
          >
            <MoreVertical size={24} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="deck-hero__overview">
          <ProgressRing value={p.percent} size={92} stroke={10} label="Napredek kompleta" />
          <div className="deck-hero__summary">
            <p className="deck-hero__meta">
              <span>{cardCountLabel(p.total)}</span>
              <span aria-hidden="true">·</span>
              <span>vadil {deck.practised}-krat</span>
            </p>
            <div className="deck-hero__stats">
              {['well', 'ok', 'poor'].map((key) => {
                const status = CARD_STATUS[key];
                return (
                  <div key={key} className={`stat stat--${status.cls}`}>
                    <span className="stat__dot" aria-hidden="true" />
                    <span className="stat__value">{p[key]}</span>
                    <span className="stat__label">{status.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="deck-hero__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onPractice(deck)}
          >
            <Play size={18} strokeWidth={2} aria-hidden="true" />
            Vadi
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setAdding(true)}
          >
            <Plus size={18} strokeWidth={2} aria-hidden="true" />
            Dodaj
          </button>
        </div>
      </section>

      <section className="cardlist">
        <div className="cardlist__head">
          <h2 className="cardlist__heading">Flashcardi</h2>
        </div>

        {deck.cards.length > 0 && (
          <>
            <div className="searchfield">
              <Search className="searchfield__icon" size={20} strokeWidth={1.75} aria-hidden="true" />
              <input
                type="search"
                className="searchfield__input"
                placeholder="Išči flashcarde"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Išči flashcarde"
              />
            </div>

            <div className="deckfilter-shell">
              <div
                ref={filterRef}
                className="deckfilter"
                role="group"
                aria-label="Filtriraj flashcarde po znanju"
              >
                {availableFilters.map((f) => {
                  const active = activeFilter === f.id;
                  const cls = f.id === 'all' ? 'all' : CARD_STATUS[f.id].cls;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`deckfilter__chip deckfilter__chip--${cls}${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setFilter(f.id)}
                    >
                      <span className="deckfilter__dot" aria-hidden="true" />
                      <span>{f.label}</span>
                      <span className="deckfilter__count">{counts[f.id]}</span>
                    </button>
                  );
                })}
              </div>
              <span
                className={`deckfilter-fade deckfilter-fade--start${filterFade.start ? ' is-visible' : ''}`}
                aria-hidden="true"
              />
              <span
                className={`deckfilter-fade deckfilter-fade--end${filterFade.end ? ' is-visible' : ''}`}
                aria-hidden="true"
              />
            </div>
          </>
        )}

        {deck.cards.length === 0 ? (
          <div className="empty">
            <p className="empty__text">Ta komplet je še prazen. Dodaj prvi flashcard.</p>
          </div>
        ) : visibleCards.length === 0 ? (
          <div className="empty">
            <p className="empty__text">Ni zadetkov za »{query}«.</p>
            <button type="button" className="btn btn--tertiary btn--sm" onClick={clearFilters}>
              Počisti iskanje
            </button>
          </div>
        ) : (
          <ul className="cardlist__items">
            {visibleCards.map((card) => {
              const status = cardStatus(card.score);
              const StatusIcon = status.icon;
              return (
                <li key={card.id} className="flashcard">
                  <button
                    type="button"
                    className="flashcard__preview-trigger"
                    onClick={() => {
                      setPreviewFlipped(false);
                      setPreviewCard(card);
                    }}
                    aria-label={`Predogled flashcarda: ${card.front}`}
                  >
                    <span className="flashcard__indicators">
                      <CardTypeBadge type={card.type} className="flashcard__type" />
                      <span
                        className={`flashcard__status flashcard__status--${status.cls}`}
                        role="img"
                        aria-label={status.label}
                        title={status.label}
                      >
                        <StatusIcon size={14} strokeWidth={2} aria-hidden="true" />
                      </span>
                    </span>
                    <span className="flashcard__text">
                      <span className="flashcard__front">{card.front}</span>
                      <span className="flashcard__back">{card.back}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--small flashcard__options"
                    onClick={() => setCardMenu(card)}
                    aria-label="Možnosti flashcarda"
                  >
                    <MoreVertical size={20} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {adding && (
        <AddCardSheet
          color={deck.color}
          onClose={() => setAdding(false)}
          onAddCard={(card) => {
            onAddCard(card);
            onToast('Flashcard dodan.');
          }}
          onAddCards={(cards) => {
            onAddCards(cards);
            onToast(`${cards.length} flashcardov dodanih.`);
          }}
          onTokensChange={onTokensChange}
          tokens={tokens}
          nextTopUpHours={nextTopUpHours}
        />
      )}

      {deckOptions && (
        <DeckOptionsSheet
          deck={deck}
          onRename={() => setRenaming(true)}
          onChangeColor={(color) => onSetDeckColor(deck.id, color)}
          onDelete={() => setDeleteRequested(true)}
          onShare={() => setSharing(true)}
          onReset={() => setResetRequested(true)}
          onClose={() => {
            if (deleteRequested) {
              setDeleteRequested(false);
              setDeckOptions(false);
              setConfirmDelete(true);
            } else if (resetRequested) {
              setResetRequested(false);
              setDeckOptions(false);
              setConfirmReset(true);
            } else {
              setDeckOptions(false);
            }
          }}
        />
      )}

      {confirmReset && (
        <Dialog
          title="Ponastavi napredek?"
          description="Napredek vseh flashcardov bo ponastavljen na »Ne znam«."
          confirmLabel="Ponastavi"
          cancelLabel="Prekliči"
          danger
          onConfirm={() => {
            setConfirmReset(false);
            onResetProgress(deck.id);
            onToast('Napredek ponastavljen.');
          }}
          onCancel={() => setConfirmReset(false)}
        />
      )}

      {confirmDelete && (
        <Dialog
          title="Izbriši komplet?"
          description={`Komplet »${deck.name}« in vsi flashcardi v njem bodo trajno izbrisani.`}
          confirmLabel="Izbriši"
          cancelLabel="Prekliči"
          danger
          onConfirm={() => {
            setConfirmDelete(false);
            onDeleteDeck(deck.id);
          }}
          onCancel={() => setConfirmDelete(false)}
        />
      )}

      {sharing && (
        <ShareDeckSheet
          deck={deck}
          onToast={onToast}
          onClose={() => setSharing(false)}
        />
      )}

      {previewCard && (
        <Sheet
          title="Predogled flashcarda"
          onClose={() => setPreviewCard(null)}
        >
          <div className="flashcard-preview">
            <p className="flashcard-preview__type">{cardTypeLabel(previewCard.type)}</p>
            <div className="flashcard-preview__stage">
              <button
                type="button"
                className={`card3d${previewFlipped ? ' card3d--flipped' : ''}`}
                onClick={() => {
                  playUiSound('flip');
                  setPreviewFlipped((flipped) => !flipped);
                }}
                aria-label={previewFlipped ? 'Pokaži sprednjo stran' : 'Pokaži zadnjo stran'}
              >
                <span className="card3d__inner">
                  <span className="card3d__face card3d__face--front">
                    <span className="card3d__eyebrow">
                      {previewCard.type === 'cloze' ? 'Dopolni manjkajoči del' : 'Sprednja stran'}
                    </span>
                    <span className="card3d__text">
                      {previewCard.type === 'cloze' ? (
                        <ClozePreview sentence={previewCard.front} answer={previewCard.back} />
                      ) : (
                        previewCard.front
                      )}
                    </span>
                  </span>
                  <span className="card3d__face card3d__face--back">
                    <span className="card3d__eyebrow">
                      {previewCard.type === 'cloze' ? 'Pravilen odgovor' : 'Zadnja stran'}
                    </span>
                    <span className="card3d__text">
                      {previewCard.type === 'cloze' ? (
                        <ClozePreview
                          sentence={previewCard.front}
                          answer={previewCard.back}
                          reveal
                        />
                      ) : (
                        previewCard.back
                      )}
                    </span>
                  </span>
                </span>
              </button>
            </div>
            <p className="flashcard-preview__hint">Dotakni se kartice, da jo obrneš.</p>
          </div>
        </Sheet>
      )}

      {renaming && (
        <DeckNameSheet
          title="Preimenuj komplet"
          initialValue={deck.name}
          submitLabel="Shrani"
          color={deck.color}
          onSubmit={(name) => {
            onRenameDeck(deck.id, name);
            onToast('Komplet preimenovan.');
          }}
          onClose={() => setRenaming(false)}
        />
      )}

      {cardMenu && (
        <Sheet title={cardMenu.front} onClose={() => setCardMenu(null)}>
          <div className="optionsmenu">
            <SheetAction
              className="optionsmenu__item"
              onAction={() => setEditing(cardMenu)}
            >
              <Pencil size={24} strokeWidth={1.75} aria-hidden="true" />
              <span>Uredi</span>
            </SheetAction>
            {otherDecks.length > 0 && (
              <SheetAction
                className="optionsmenu__item"
                onAction={() => setMoving(cardMenu)}
              >
                <ArrowRightLeft size={24} strokeWidth={1.75} aria-hidden="true" />
                <span>Premakni v drug komplet</span>
              </SheetAction>
            )}
            <SheetAction
              className="optionsmenu__item optionsmenu__item--danger"
              onAction={() => onDeleteCard(cardMenu.id)}
            >
              <Trash2 size={24} strokeWidth={1.75} aria-hidden="true" />
              <span>Izbriši flashcard</span>
            </SheetAction>
          </div>
        </Sheet>
      )}

      {editing && (
        <Sheet title="Uredi flashcard" onClose={() => setEditing(null)} dataDeckColor={deck.color}>
          <CardForm
            initialFront={editing.front}
            initialBack={editing.back}
            initialType={editing.type || 'oneway'}
            submitLabel="Shrani"
            onSubmit={(patch) => {
              onEditCard(editing.id, patch);
              onToast('Flashcard shranjen.');
            }}
            onCancel={() => setEditing(null)}
          />
        </Sheet>
      )}

      {moving && (
        <Sheet title="Premakni flashcard" onClose={() => setMoving(null)}>
          <div className="optionsmenu">
            {otherDecks.map((d) => (
              <SheetAction
                key={d.id}
                className="optionsmenu__item"
                onAction={() => {
                  onMoveCard(moving.id, d.id);
                  onToast(`Flashcard premaknjen v komplet ${d.name}.`);
                }}
              >
                <Layers size={24} strokeWidth={1.75} aria-hidden="true" className="deck-color-icon" data-deck-color={d.color || DEFAULT_DECK_COLOR} />
                <span>{d.name}</span>
              </SheetAction>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}
