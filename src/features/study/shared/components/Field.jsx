export function Field({ id, label, type = 'text', textarea = false, ...props }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      {textarea ? (
        <textarea id={id} className="field__input field__input--area" rows={3} {...props} />
      ) : (
        <input id={id} type={type} className="field__input" {...props} />
      )}
    </div>
  );
}
