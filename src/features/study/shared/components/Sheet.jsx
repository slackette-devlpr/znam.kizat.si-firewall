import { createContext, useContext, useEffect, useRef, useState } from 'react';

export const SHEET_CLOSE_MS = 200;

// Število trenutno odprtih plošč — drsnik telesa zaklenemo, dokler ni zaprta še zadnja.
let openSheetCount = 0;

const SheetCloseContext = createContext(null);

export function useSheetClose() {
  return useContext(SheetCloseContext);
}

export function Sheet({ title, onClose, children, footer, dismissable = true, leaving, dataDeckColor }) {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const timeoutRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dismissableRef = useRef(dismissable);
  dismissableRef.current = dismissable;

  const requestClose = () => {
    if (!dismissableRef.current) return;
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    timeoutRef.current = window.setTimeout(() => onCloseRef.current(), SHEET_CLOSE_MS);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    openSheetCount += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      openSheetCount -= 1;
      if (openSheetCount <= 0) document.body.style.overflow = '';
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
    // requestClose uporablja samo referenco — varno ujeti prvo vrednost.
  }, []);

  const isClosing = closing || leaving;

  return (
    <div
      className={`sheet-overlay${isClosing ? ' sheet-overlay--closing' : ''}`}
      onClick={requestClose}
    >
      <div
        className={`sheet${isClosing ? ' sheet--closing' : ''}`}
        data-deck-color={dataDeckColor}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet__handle" aria-hidden="true" />
        {title && <h2 className="sheet__title">{title}</h2>}
        <SheetCloseContext.Provider value={requestClose}>
          <div className="sheet__body">{children}</div>
          {footer && <div className="sheet__footer">{footer}</div>}
        </SheetCloseContext.Provider>
      </div>
    </div>
  );
}

// Gumb, ki zapre ploščo z animacijo (za gumbe znotraj plošče, npr. »Prekliči«).
export function SheetCloseButton({ className, onClose, children }) {
  const close = useSheetClose();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (close) {
          close();
        } else {
          onClose?.();
        }
      }}
    >
      {children}
    </button>
  );
}

// Gumb, ki najprej izvede akcijo in nato ploščo zapre z animacijo.
export function SheetAction({ className, onAction, children, ...rest }) {
  const close = useSheetClose();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        onAction?.();
        if (close) close();
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
