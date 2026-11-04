import { useState } from 'react';
import { ArrowRight, ArrowRightLeft, TextCursorInput } from 'lucide-react';
import { Field } from '../../shared/components/Field.jsx';
import { SheetCloseButton, useSheetClose } from '../../shared/components/Sheet.jsx';

const CARD_TYPES = [
  { id: 'oneway', label: 'Enosmerna', Icon: ArrowRight },
  { id: 'twoway', label: 'Dvosmerna', Icon: ArrowRightLeft },
  { id: 'cloze', label: 'Dopolni', Icon: TextCursorInput },
];

function renderCloze(sentence, answer, reveal) {
  if (!answer) return sentence;
  const index = sentence.indexOf(answer);
  if (index === -1) return sentence;

  return (
    <>
      {sentence.slice(0, index)}
      {reveal ? (
        <mark className="cloze-preview__answer">{answer}</mark>
      ) : (
        <span className="cloze-preview__blank" aria-label="skriti odgovor">
          {answer.replace(/[^\s]/g, '\u00a0')}
        </span>
      )}
      {sentence.slice(index + answer.length)}
    </>
  );
}

export function CardForm({
  initialFront = '',
  initialBack = '',
  initialType = 'oneway',
  submitLabel,
  onSubmit,
  onCancel,
}) {
  const [front, setFront] = useState(initialFront);
  const [back, setBack] = useState(initialBack);
  const [type, setType] = useState(initialType);
  const close = useSheetClose();
  const cleanFront = front.trim();
  const cleanBack = back.trim();
  const answerCount = cleanBack ? cleanFront.split(cleanBack).length - 1 : 0;
  const invalidCloze = type === 'cloze' && answerCount !== 1;
  const canSave = cleanFront !== '' && cleanBack !== '' && !invalidCloze;

  const submit = (e) => {
    e.preventDefault();
    if (!canSave) return;
    onSubmit({ front: cleanFront, back: cleanBack, type });
    if (close) close();
    else onCancel?.();
  };

  return (
    <form className="cardform" onSubmit={submit}>
      <fieldset className="card-type-picker">
        <legend className="field__label">Vrsta kartice</legend>
        <div className="card-type-picker__options" role="group" aria-label="Izberi vrsto kartice">
          {CARD_TYPES.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`card-type-option${type === id ? ' card-type-option--selected' : ''}`}
              aria-pressed={type === id}
              onClick={() => setType(id)}
            >
              <Icon size={19} strokeWidth={2} aria-hidden="true" />
              <strong>{label}</strong>
            </button>
          ))}
        </div>
      </fieldset>

      <Field
        id="card-front"
        label={type === 'cloze' ? 'Stavek z odgovorom' : 'Sprednja stran'}
        value={front}
        onChange={(e) => {
          setFront(e.target.value);
        }}
        placeholder={type === 'cloze' ? 'Mitoza se konča z nastankom dveh celic.' : 'Vprašanje ali pojem'}
        textarea={type === 'cloze'}
        autoFocus
      />
      {type === 'cloze' ? (
        <>
          <Field
            id="card-back"
            label="Beseda ali fraza, ki bo skrita"
            value={back}
            onChange={(e) => setBack(e.target.value)}
            placeholder="dveh celic"
          />
          {invalidCloze && cleanBack && (
            <p className="cardform__validation" role="status">
              Odgovor mora biti v stavku natanko enkrat. Označi kratek, jasen del.
            </p>
          )}
          <div className="cloze-preview" aria-live="polite">
            <span className="cloze-preview__label">Predogled</span>
            <p className="cloze-preview__text">
              {cleanFront
                ? renderCloze(cleanFront, cleanBack, false)
                : 'Tvoj stavek z manjkajočim odgovorom se bo prikazal tukaj.'}
            </p>
          </div>
        </>
      ) : (
        <Field
          id="card-back"
          label="Zadnja stran"
          textarea
          value={back}
          onChange={(e) => setBack(e.target.value)}
          placeholder="Odgovor ali razlaga"
        />
      )}
      <div className="form-actions">
        <SheetCloseButton className="btn btn--secondary" onClose={onCancel}>
          Prekliči
        </SheetCloseButton>
        <button type="submit" className="btn btn--primary" disabled={!canSave}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
