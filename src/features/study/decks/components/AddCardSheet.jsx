import { useEffect, useRef, useState } from 'react';
import { Camera, Upload, Sparkles, Check, Pencil, ScanLine } from 'lucide-react';
import { Sheet, SheetAction, SHEET_CLOSE_MS } from '../../shared/components/Sheet.jsx';
import { CardForm } from './CardForm.jsx';
import { makeId, hoursLabel } from '../../shared/lib/utils.js';
import { compressImage } from '../../tutor/lib/tutor.js';
import { extractCardsFromImage } from '../lib/extract.js';
import { CardTypeBadge, cardTypeLabel } from './CardTypeBadge.jsx';

const titles = {
  choose: 'Dodaj flashcard',
  manual: 'Nov flashcard',
  source: 'Poslikaj ali naloži',
  scanning: 'Pripravljanje flashcardov',
  review: 'Preveri flashcarde',
};

const SCAN_LABELS = [
  'Prebiram zapiske',
  'Prepoznavam ključne informacije',
  'Izbiram pomembne pojme',
  'Oblikujem vprašanja',
  'Pripravljam odgovore',
  'Ustvarjam flashcarde',
  'Skoraj končano',
];

function ReviewFront({ card }) {
  if (card.type !== 'cloze') return card.front;
  const index = card.front.indexOf(card.back);
  if (index === -1) return card.front;

  return (
    <>
      {card.front.slice(0, index)}
      <span className="review__blank" aria-label="skriti odgovor">
        {'\u00a0\u00a0\u00a0\u00a0\u00a0'}
      </span>
      {card.front.slice(index + card.back.length)}
    </>
  );
}

export function AddCardSheet({ color, onClose, onAddCard, onAddCards, onTokensChange, tokens, nextTopUpHours }) {
  const [step, setStep] = useState('choose');
  const stepRef = useRef(step);
  stepRef.current = step;
  const [cards, setCards] = useState([]);
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState('');
  const [outgoing, setOutgoing] = useState(null);
  const [scanIndex, setScanIndex] = useState(0);
  const timerRef = useRef(null);

  const fileRef = useRef(null);
  const cameraRef = useRef(null);

  const outOfTokens = (tokens ?? 0) <= 0;

  const goTo = (next) => {
    if (next === stepRef.current) return;
    const current = stepRef.current;
    stepRef.current = next;
    setOutgoing(current);
    setStep(next);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setOutgoing(null), SHEET_CLOSE_MS);
  };

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  useEffect(() => {
    if (step !== 'scanning') return;
    setScanIndex(0);
  }, [step]);

  useEffect(() => {
    if (step !== 'scanning' || scanIndex >= SCAN_LABELS.length - 1) return;
    const id = window.setTimeout(() => setScanIndex((i) => i + 1), 2500);
    return () => window.clearTimeout(id);
  }, [step, scanIndex]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Izberi slikovno datoteko.');
      goTo('source');
      return;
    }
    setError('');
    goTo('scanning');
    try {
      const dataUrl = await compressImage(file);
      const { cards: extracted, tokens } = await extractCardsFromImage(dataUrl);
      if (typeof tokens === 'number') onTokensChange?.(tokens);
      if (extracted.length === 0) {
        setError('Na sliki ni bilo prepoznane snovi za flashcarde. Poskusi z drugo sliko.');
        goTo('source');
        return;
      }
      const withIds = extracted.map((c) => ({ id: makeId('c'), ...c }));
      setCards(withIds);
      setSelected(withIds.map((c) => c.id));
      goTo('review');
    } catch (err) {
      setError(err.message || 'Branja zapiskov ni uspelo. Poskusi znova.');
      goTo('source');
    }
  };

  const toggle = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const chosen = cards.filter((c) => selected.includes(c.id));

  const renderBody = (s) => {
    if (s === 'choose') {
      return (
        <div className="addchoose">
          <button type="button" className="addchoose__option" onClick={() => goTo('manual')}>
            <span className="addchoose__icon">
              <Pencil size={24} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span>
              <strong>Napiši ročno</strong>
              <small>Dodaj flashcard po enega.</small>
            </span>
          </button>
          <button
            type="button"
            className="addchoose__option"
            onClick={() => goTo('source')}
            disabled={outOfTokens}
          >
            <span className="addchoose__icon">
              <ScanLine size={24} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span>
              <strong>Poslikaj ali naloži</strong>
              <small>Znam prebere zapiske in predlaga flashcarde.</small>
            </span>
          </button>
          {outOfTokens && (
            <p className="credit-note">
              <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Zmanjkalo ti je kreditov. +6 kreditov dobiš {hoursLabel(nextTopUpHours)}.</span>
            </p>
          )}
        </div>
      );
    }
    if (s === 'manual') {
      return (
        <CardForm
          submitLabel="Dodaj flashcard"
          onSubmit={(card) => {
            onAddCard(card);
          }}
          onCancel={onClose}
        />
      );
    }
    if (s === 'source') {
      return (
        <div className="addsource">
          <button
            type="button"
            className="addsource__option"
            onClick={() => cameraRef.current?.click()}
            disabled={outOfTokens}
          >
            <Camera size={28} strokeWidth={1.75} aria-hidden="true" />
            <span>Poslikaj zapiske</span>
          </button>
          <button
            type="button"
            className="addsource__option"
            onClick={() => fileRef.current?.click()}
            disabled={outOfTokens}
          >
            <Upload size={28} strokeWidth={1.75} aria-hidden="true" />
            <span>Naloži sliko</span>
          </button>
          {outOfTokens && (
            <p className="credit-note">
              <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Zmanjkalo ti je kreditov. +6 kreditov dobiš {hoursLabel(nextTopUpHours)}.</span>
            </p>
          )}
          {error && <p className="addsource__error">{error}</p>}
        </div>
      );
    }
    if (s === 'scanning') {
      return (
        <div className="scanning" role="status">
          <div className="scanning__visual" aria-hidden="true">
            <div className="scanning__page">
              <span className="scanning__line" />
              <span className="scanning__line" />
              <span className="scanning__line" />
              <span className="scanning__line" />
              <span className="scanning__beam" />
            </div>
            <Sparkles className="scanning__spark scanning__spark--1" size={18} strokeWidth={1.75} />
            <Sparkles className="scanning__spark scanning__spark--2" size={14} strokeWidth={1.75} />
            <Sparkles className="scanning__spark scanning__spark--3" size={16} strokeWidth={1.75} />
          </div>
          <p>
            {SCAN_LABELS[scanIndex]}
            <span className="scanning__dots" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </p>
        </div>
      );
    }
    if (s === 'review') {
      return (
        <div className="review">
          <p className="review__hint">Izberi flashcarde, ki jih želiš dodati.</p>
          <ul className="review__list">
            {cards.map((c) => {
              const on = selected.includes(c.id);
              return (
                <li key={c.id} className={`review__item${on ? ' review__item--on' : ''}`}>
                  <button
                    type="button"
                    className={`review__toggle${on ? ' review__toggle--on' : ''}`}
                    onClick={() => toggle(c.id)}
                    aria-pressed={on}
                    aria-label={on ? 'Odstrani flashcard' : 'Obdrži flashcard'}
                  >
                    {on && <Check size={18} strokeWidth={2} aria-hidden="true" />}
                  </button>
                  <div className="review__text">
                    <div className="review__title">
                      <CardTypeBadge type={c.type} />
                      <span className="review__type-label">{cardTypeLabel(c.type)}</span>
                    </div>
                    <p className="review__front"><ReviewFront card={c} /></p>
                    <p className="review__back">{c.back}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      );
    }
    return null;
  };

  const renderFooter = (s) => {
    if (s !== 'review') return null;
    return (
      <div className="form-actions">
        <button type="button" className="btn btn--secondary" onClick={() => goTo('source')}>
          Nazaj
        </button>
        <SheetAction
          className="btn btn--primary"
          disabled={chosen.length === 0}
          onAction={() => {
            onAddCards(chosen.map(({ front, back, type }) => ({ front, back, type })));
          }}
        >
          Dodaj {chosen.length}
        </SheetAction>
      </div>
    );
  };

  return (
    <>
      {outgoing && (
        <Sheet
          key={`out-${outgoing}`}
          title={titles[outgoing]}
          onClose={() => {}}
          dismissable={false}
          leaving
          dataDeckColor={color}
        >
          {renderBody(outgoing)}
        </Sheet>
      )}
      <Sheet
        key={`step-${step}`}
        title={titles[step]}
        onClose={onClose}
        dismissable={step !== 'scanning'}
        footer={renderFooter(step)}
        dataDeckColor={color}
      >
        {renderBody(step)}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={onFile}
        />
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
      </Sheet>
    </>
  );
}
