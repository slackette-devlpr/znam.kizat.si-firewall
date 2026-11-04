import { useEffect, useRef, useState } from 'react';

const CLOSE_MS = 200;

export function Toast({ message, undo, onClose }) {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimeoutRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    closeTimeoutRef.current = window.setTimeout(() => onCloseRef.current(), CLOSE_MS);
  };

  useEffect(() => {
    const autoClose = window.setTimeout(requestClose, 4000);
    return () => {
      window.clearTimeout(autoClose);
      if (closeTimeoutRef.current) window.clearTimeout(closeTimeoutRef.current);
    };
    // requestClose uporablja samo reference — varno ujeti prvo vrednost.
  }, []);

  return (
    <div className={`toast${closing ? ' toast--closing' : ''}`} role="status">
      <span className="toast__msg">{message}</span>
      {undo && (
        <button
          type="button"
          className="toast__undo"
          onClick={() => {
            undo();
            requestClose();
          }}
        >
          Razveljavi
        </button>
      )}
    </div>
  );
}
