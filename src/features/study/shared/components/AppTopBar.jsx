import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { TokenBadge } from './TokenBadge.jsx';
import { hoursLabel } from '../lib/utils.js';

// Trajanje izhodne animacije mehurčka s krediti (ujemati se mora s CSS).
const POPOVER_CLOSE_MS = 160;

export function AppTopBar({ title, remaining, total, nextTopUpHours }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const timeoutRef = useRef(null);
  const wrapRef = useRef(null);

  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    timeoutRef.current = window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
      closingRef.current = false;
    }, POPOVER_CLOSE_MS);
  };

  const toggle = () => {
    if (open) {
      requestClose();
    } else {
      closingRef.current = false;
      setClosing(false);
      setOpen(true);
    }
  };

  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') requestClose();
    };
    const onPointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) requestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, [open]);

  return (
    <header className="apptopbar">
      <div className="apptopbar__inner">
        <div className="apptopbar__left">
          <span className="landing-logo">
            <span className="landing-logo__mark" aria-hidden="true">
              <img className="landing-logo__img" src="/favicon.png" alt="" />
            </span>
            {title}
          </span>
        </div>
        <div className="apptopbar__credits" ref={wrapRef}>
          <TokenBadge remaining={remaining} total={total} onClick={toggle} />
          {open && (
            <div
              className={`credits-popover${closing ? ' credits-popover--closing' : ''}`}
              role="dialog"
              aria-label="AI krediti"
            >
              <div className="credits-popover__title">
                <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
                AI krediti
              </div>
              <p className="credits-popover__desc">
                AI krediti so valuta za AI funkcije: sporočilo tutorju porabi 1 kredit, pretvorba
                slike v flashcarde pa 2 kredita.
              </p>
              <p className="credits-popover__next">
                <strong>+6 kreditov</strong> dobiš {hoursLabel(nextTopUpHours)}.
              </p>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
