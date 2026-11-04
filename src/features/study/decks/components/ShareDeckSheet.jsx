import { useState } from 'react';
import { Sheet, useSheetClose } from '../../shared/components/Sheet.jsx';
import { api } from '../../shared/lib/api.js';
import { DEFAULT_DECK_COLOR } from '../../../../../shared/deckColors.js';

// Vnos e-poštnega naslova sošolca in pošiljanje povabila za deljenje kompleta.
export function ShareDeckSheet({ deck, onClose, onToast }) {
  return (
    <Sheet title="Deli z sošolci" onClose={onClose}>
      <ShareDeckForm deck={deck} onClose={onClose} onToast={onToast} />
    </Sheet>
  );
}

function ShareDeckForm({ deck, onClose, onToast }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = useSheetClose();

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Vnesi e-poštni naslov sošolca.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await api('POST', '/shares', { deckId: deck.id, email: trimmed });
      onToast?.(
        data.already
          ? 'Povabilo za ta komplet je bilo že poslano.'
          : 'Povabilo poslano.'
      );
      if (close) close();
      else onClose();
    } catch (err) {
      setError(err.message || 'Pošiljanje ni uspelo.');
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="sharesheet"
      data-deck-color={deck.color || DEFAULT_DECK_COLOR}
    >
      <p className="auth-card__desc">
        Vnesi e-poštni naslov sošolca. Ko bo povabilo sprejel, se bo komplet dodal v
        njegov račun.
      </p>
      <div className="field">
        <label className="field__label" htmlFor="share-email">
          E-poštni naslov
        </label>
        <input
          id="share-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          className="field__input"
          placeholder="ime.priimek@primer.si"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
        />
      </div>
      {error && <p className="auth-card__error">{error}</p>}
      <div className="form-actions">
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? 'Pošiljam …' : 'Pošlji povabilo'}
        </button>
      </div>
    </form>
  );
}
