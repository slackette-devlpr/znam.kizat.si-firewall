import { Sparkles } from 'lucide-react';

export function TokenBadge({ remaining, total, onClick }) {
  return (
    <button
      type="button"
      className="token-badge"
      onClick={onClick}
      aria-label={`AI krediti: ${remaining} od ${total}`}
    >
      <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
      <span>
        {remaining}/{total}
      </span>
    </button>
  );
}
