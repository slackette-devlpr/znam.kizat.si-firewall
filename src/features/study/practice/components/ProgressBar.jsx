export function ProgressBar({ value, className = '' }) {
  return (
    <div
      className={`progress${className ? ` ${className}` : ''}`}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="progress__bar" style={{ width: `${value}%` }} />
    </div>
  );
}
