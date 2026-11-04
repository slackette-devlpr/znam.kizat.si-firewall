import { useState } from 'react';
import { Sheet, SheetCloseButton, useSheetClose } from '../../shared/components/Sheet.jsx';
import { Field } from '../../shared/components/Field.jsx';
import { DEFAULT_DECK_COLOR } from '../../../../../shared/deckColors.js';

export function DeckNameSheet({
  title,
  label = 'Ime kompleta',
  initialValue = '',
  submitLabel,
  onSubmit,
  onClose,
  color,
}) {
  const [name, setName] = useState(initialValue);
  const canSave = name.trim() !== '';

  return (
    <Sheet title={title} onClose={onClose}>
      <DeckNameForm
        label={label}
        name={name}
        onNameChange={setName}
        canSave={canSave}
        submitLabel={submitLabel}
        onSubmit={onSubmit}
        onClose={onClose}
        color={color}
      />
    </Sheet>
  );
}

function DeckNameForm({ label, name, onNameChange, canSave, submitLabel, onSubmit, onClose, color }) {
  const close = useSheetClose();

  const submit = (e) => {
    e.preventDefault();
    if (!canSave) return;
    onSubmit(name.trim());
    if (close) close();
    else onClose();
  };

  return (
    <form className="namesheet" data-deck-color={color || DEFAULT_DECK_COLOR} onSubmit={submit}>
      <Field
        id="deck-name"
        label={label}
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
        placeholder="Npr. Biologija"
        autoFocus
      />
      <div className="form-actions">
        <SheetCloseButton className="btn btn--secondary" onClose={onClose}>
          Prekliči
        </SheetCloseButton>
        <button type="submit" className="btn btn--primary" disabled={!canSave}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
