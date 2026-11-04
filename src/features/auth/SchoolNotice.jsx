// Obvestilo, da uporabnikova šola še ni podprta.
// Prikaže se po zaprtju registracije, ko e-poštni naslov ni iz dovoljene šole.
import { useEffect, useRef, useState } from 'react';

const CLOSE_MS = 200;

export function SchoolNotice({ onClose }) {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const timeoutRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    timeoutRef.current = window.setTimeout(() => onCloseRef.current(), CLOSE_MS);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
    // requestClose uporablja samo reference — varno ujeti prvo vrednost.
  }, []);

  return (
    <div
      className={`auth-overlay${closing ? ' auth-overlay--closing' : ''}`}
      onClick={requestClose}
    >
      <div
        className={`auth-card${closing ? ' auth-card--closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Tvoje šole še ni v Znam"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="auth-card__title auth-card__title--no-close">Tvoje šole še ni v Znam</h2>

        <p className="auth-card__desc">
          Znam je trenutno na voljo le za nekatere šole, tvoje pa še ni na seznamu.
          Zato se s tem e-poštnim naslovom ne moreš registrirati.
        </p>

        <p className="auth-card__desc">
          Lahko nam pišeš na{' '}
          <a
            href="mailto:info@kizat.si"
            style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}
          >
            info@kizat.si
          </a>{' '}
            pogledali bomo, kaj lahko naredimo.
        </p>

        <div className="form-actions">
          <button type="button" className="btn btn--primary" onClick={requestClose}>
            V redu
          </button>
        </div>
      </div>
    </div>
  );
}
