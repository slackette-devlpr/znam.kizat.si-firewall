import { useEffect, useRef, useState } from 'react';

// Trajanje izhodne animacije pogovornega okna (ujemati se mora s CSS).
export const DIALOG_CLOSE_MS = 200;

export function Dialog({
  title,
  description,
  confirmLabel = 'Potrdi',
  cancelLabel = 'Prekliči',
  danger = false,
  dismissable = true,
  onConfirm,
  onCancel,
  children,
  className = '',
  role = 'alertdialog',
  dataDeckColor,
}) {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const timeoutRef = useRef(null);

  const dismissableRef = useRef(dismissable);
  dismissableRef.current = dismissable;
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  const finish = (callback) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    timeoutRef.current = window.setTimeout(() => callback(), DIALOG_CLOSE_MS);
  };

  const requestCancel = () => finish(() => onCancelRef.current());

  const requestDismiss = () => {
    if (!dismissableRef.current) return;
    requestCancel();
  };

  const requestConfirm = () => finish(() => onConfirmRef.current());

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') requestDismiss();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleOverlayClick = () => requestDismiss();

  return (
    <div
      className={`dialog-overlay${closing ? ' dialog-overlay--closing' : ''}`}
      onClick={handleOverlayClick}
    >
      <div
        className={`dialog${closing ? ' dialog--closing' : ''}${className ? ` ${className}` : ''}`}
        data-deck-color={dataDeckColor}
        role={role}
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="dialog__title">{title}</h2>
        {description && <p className="dialog__desc">{description}</p>}
        {children}
        <div className="dialog__actions">
          <button type="button" className="btn btn--secondary" onClick={requestCancel}>
            {cancelLabel}
          </button>
          {confirmLabel && (
            <button
              type="button"
              className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
              onClick={requestConfirm}
            >
              {confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
