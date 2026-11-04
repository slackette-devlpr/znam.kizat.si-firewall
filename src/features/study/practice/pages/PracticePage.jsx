import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Minus, RefreshCw, X } from 'lucide-react';
import { ProgressBar } from '../components/ProgressBar.jsx';
import { Dialog } from '../../shared/components/Dialog.jsx';
import { shuffle } from '../../shared/lib/utils.js';
import { playUiSound } from '../../shared/lib/sounds.js';
import { DEFAULT_DECK_COLOR } from '../../../../../shared/deckColors.js';

const ANSWERS = {
  know: { label: 'Znam', icon: Check, cls: 'well' },
  kinda: { label: 'Delno znam', icon: RefreshCw, cls: 'ok' },
  dont: { label: 'Ne znam', icon: X, cls: 'poor' },
};

function ClozeSentence({ sentence, answer, reveal = false }) {
  const index = sentence.indexOf(answer);
  if (index === -1) return sentence;

  return (
    <>
      {sentence.slice(0, index)}
      {reveal ? (
        <mark className="cloze-answer">{answer}</mark>
      ) : (
        <span className="cloze-gap" aria-label="manjkajoči del">
          {'\u00a0\u00a0\u00a0\u00a0\u00a0'}
        </span>
      )}
      {sentence.slice(index + answer.length)}
    </>
  );
}

const DONE_MESSAGES = {
  perfect: ['Odlično', 'Popolno', 'Brez napake'],
  good: ['Bravo', 'Lepo opravljeno', 'Super'],
  neutral: ['Dobro ti gre', 'Nadaljuj tako', 'Korak naprej'],
  tough: ['Vaja dela mojstra', 'Vsak začetek je težek', 'Ne obupaj'],
};

function scoreMessage({ up, down, same }) {
  const total = up + down + same;
  if (total === 0) return 'Vadba končana';

  let tier;
  if (down === 0 && up > 0) tier = 'perfect';
  else if (up > down) tier = 'good';
  else if (up === down) tier = 'neutral';
  else tier = 'tough';

  const messages = DONE_MESSAGES[tier];
  return messages[Math.floor(Math.random() * messages.length)];
}

const CONFETTI_COLORS = ['var(--accent)', 'var(--success)', '#f6c343', 'var(--accent-hover)'];

const CONFETTI = Array.from({ length: 18 }, (_, i) => {
  const angle = (Math.PI * 2 * i) / 18 + (i % 3) * 0.28;
  const dist = 64 + ((i * 17) % 48);
  const round = i % 4 === 0;
  const w = round ? 8 : 6 + (i % 3);
  const h = round ? 8 : 11 + (i % 5);
  return {
    id: i,
    tx: `${(Math.cos(angle) * dist).toFixed(1)}px`,
    ty: `${(Math.sin(angle) * dist - 16).toFixed(1)}px`,
    rot: `${(i * 53 + 40) % 360}deg`,
    delay: `${(i % 4) * 40}ms`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    width: `${w}px`,
    height: `${h}px`,
    round,
  };
});

function CountUp({ value }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let raf;
    const start = performance.now();
    const duration = 650;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(eased * value));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return display;
}

export function PracticePage({ deck, onExit, onComplete }) {
  const [queue, setQueue] = useState(() =>
    shuffle(deck.cards).map((card) => ({
      card,
      showing: 1,
      reverse: card.type === 'twoway' && Math.random() < 0.5,
    }))
  );
  const [scores, setScores] = useState(() => {
    const s = {};
    for (const c of deck.cards) s[c.id] = c.score ?? 0;
    return s;
  });
  const [answered, setAnswered] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const [praise, setPraise] = useState('');
  const [stats, setStats] = useState({ up: 0, down: 0, same: 0 });
  const [confirmExit, setConfirmExit] = useState(false);
  const reviewedCards = useRef(new Set());
  const previousShowing = useRef(null);

  const current = queue[0];
  useEffect(() => {
    if (!current) return;
    const showing = `${current.card.id}-${current.showing}`;
    if (previousShowing.current && previousShowing.current !== showing) {
      playUiSound('next');
    }
    previousShowing.current = showing;
  }, [current]);

  const totalShowings = answered + queue.length;
  // Pri eni sami kartici ni vmesnega napredka — drsnik naj bo že na koncu.
  const progress =
    finished || totalShowings === 1
      ? 100
      : totalShowings
        ? Math.round((answered / totalShowings) * 100)
        : 0;

  const flip = () => {
    if (leaving || finished || flipped) return;
    playUiSound('flip');
    setFlipped(true);
  };

  const finish = (nextScores, shouldPersist = true) => {
    let up = 0;
    let down = 0;
    let same = 0;
    for (const c of deck.cards.filter((card) => reviewedCards.current.has(card.id))) {
      const before = c.score ?? 0;
      const after = nextScores[c.id] ?? before;
      if (after > before) up += 1;
      else if (after < before) down += 1;
      else same += 1;
    }
    setStats({ up, down, same });
    setPraise(scoreMessage({ up, down, same }));
    playUiSound('success');
    setFinished(true);
    if (shouldPersist) onComplete(nextScores);
  };

  const answer = (kind) => {
    if (!flipped || leaving || finished || !current) return;
    const { card, showing } = current;

    const cur = scores[card.id] ?? 0;
    const next =
      kind === 'know' ? Math.min(3, cur + 1) : kind === 'dont' ? Math.max(0, cur - 1) : cur;
    const nextScores = { ...scores, [card.id]: next };
    reviewedCards.current.add(card.id);

    const requeue = showing === 1 && kind !== 'know';
    const rest = queue.slice(1);
    const willFinish = rest.length === 0 && !requeue;

    setScores(nextScores);
    setLeaving(true);

    window.setTimeout(() => {
      setAnswered((n) => n + 1);
      if (willFinish) {
        finish(nextScores);
      } else {
        setQueue(requeue ? [...rest, { card, showing: 2, reverse: current.reverse }] : rest);
        setFlipped(false);
        setLeaving(false);
      }
    }, 220);
  };

  const confirmEarlyExit = () => {
    setConfirmExit(false);
    finish(scores, reviewedCards.current.size > 0);
  };

  if (finished) {
    return (
      <div className="practice" data-deck-color={deck.color || DEFAULT_DECK_COLOR}>
        <div className="practice-done">
          <div className="practice-done__burst" aria-hidden="true">
            {CONFETTI.map((c) => (
              <span
                key={c.id}
                className={`practice-confetti${c.round ? ' practice-confetti--round' : ''}`}
                style={{
                  '--tx': c.tx,
                  '--ty': c.ty,
                  '--rot': c.rot,
                  '--delay': c.delay,
                  '--color': c.color,
                  width: c.width,
                  height: c.height,
                }}
              />
            ))}
            <svg className="practice-done__ring" viewBox="0 0 96 96" focusable="false">
              <circle className="practice-done__ring-bg" cx="48" cy="48" r="42" />
              <circle className="practice-done__ring-arc" cx="48" cy="48" r="42" />
              <path className="practice-done__ring-check" d="M31 49 L43 61 L65 35" />
            </svg>
          </div>
          <h1 className="practice-done__title">{praise}</h1>
          <div className="practice-done__stats">
            <div className="practice-stat practice-stat--up">
              <span className="practice-stat__value">
                <ArrowUp size={18} strokeWidth={2.2} aria-hidden="true" />
                <CountUp value={stats.up} />
              </span>
              <span className="practice-stat__label">Napredovalo</span>
            </div>
            <div className="practice-stat practice-stat--down">
              <span className="practice-stat__value">
                <ArrowDown size={18} strokeWidth={2.2} aria-hidden="true" />
                <CountUp value={stats.down} />
              </span>
              <span className="practice-stat__label">Poslabšalo</span>
            </div>
            <div className="practice-stat practice-stat--same">
              <span className="practice-stat__value">
                <Minus size={18} strokeWidth={2.2} aria-hidden="true" />
                <CountUp value={stats.same} />
              </span>
              <span className="practice-stat__label">Ostalo enako</span>
            </div>
          </div>
          <div className="practice-done__cta">
            <button
              type="button"
              className="btn btn--primary btn--full"
              onClick={onExit}
            >
              Nadaljuj
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!current) return null;

  const isCloze = current.card.type === 'cloze';
  const prompt = current.reverse ? current.card.back : current.card.front;
  const answerText = current.reverse ? current.card.front : current.card.back;

  return (
    <div className="practice" data-deck-color={deck.color || DEFAULT_DECK_COLOR}>
      <header className="practice__top">
        <button
          type="button"
          className="icon-btn practice__exit"
          onClick={() => setConfirmExit(true)}
          aria-label="Končaj vadbo"
        >
          <X size={24} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <div className="practice__progress">
          <ProgressBar value={progress} />
        </div>
        <span className="practice__count">
          {answered} / {totalShowings}
        </span>
      </header>

      <div className="practice__stage">
        <div
          className={`practice-card${leaving ? ' practice-card--leaving' : ''}`}
          key={`${current.card.id}-${current.showing}`}
        >
          <button
            type="button"
            className={`card3d${flipped ? ' card3d--flipped' : ''}`}
            onClick={flip}
            aria-label={flipped ? 'Odgovor je prikazan' : 'Pokaži odgovor'}
          >
            <span className="card3d__inner">
              <span className="card3d__face card3d__face--front">
                <span className="card3d__eyebrow">
                  {isCloze
                    ? 'Dopolni manjkajoči del'
                    : current.reverse
                      ? 'Poišči pojem'
                      : 'Priklic iz spomina'}
                </span>
                <span className="card3d__text">
                  {isCloze ? (
                    <ClozeSentence sentence={current.card.front} answer={current.card.back} />
                  ) : (
                    prompt
                  )}
                </span>
              </span>
              <span className="card3d__face card3d__face--back">
                <span className="card3d__eyebrow">
                  {isCloze ? 'Pravilen odgovor' : 'Odgovor'}
                </span>
                <span className="card3d__text">
                  {isCloze ? (
                    <ClozeSentence
                      sentence={current.card.front}
                      answer={current.card.back}
                      reveal
                    />
                  ) : (
                    answerText
                  )}
                </span>
              </span>
            </span>
          </button>
        </div>
      </div>

      <p className="practice__hint">
        {flipped ? 'Kako dobro poznaš odgovor?' : 'Dotakni se kartice za odgovor.'}
      </p>

      <footer className={`practice__actions${flipped ? ' practice__actions--visible' : ''}`}>
        {Object.keys(ANSWERS).map((kind) => {
          const a = ANSWERS[kind];
          const Icon = a.icon;
          return (
            <button
              key={kind}
              type="button"
              className={`practice-btn practice-btn--${a.cls}`}
              disabled={leaving}
              onClick={() => answer(kind)}
            >
              <Icon size={22} strokeWidth={2} aria-hidden="true" />
              <span>{a.label}</span>
            </button>
          );
        })}
      </footer>

      {confirmExit && (
        <Dialog
          title="Končaj vadbo?"
          description="Tvoj napredek do zdaj se shrani, flashcardi pa dobijo nov nivo."
          confirmLabel="Končaj"
          cancelLabel="Nadaljuj z vadbo"
          dataDeckColor={deck.color || DEFAULT_DECK_COLOR}
          onConfirm={confirmEarlyExit}
          onCancel={() => setConfirmExit(false)}
        />
      )}
    </div>
  );
}
