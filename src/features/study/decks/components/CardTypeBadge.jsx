import { ArrowRight, ArrowRightLeft, TextCursorInput } from 'lucide-react';

const TYPES = {
  oneway: { label: 'Enosmerna', Icon: ArrowRight },
  twoway: { label: 'Dvosmerna', Icon: ArrowRightLeft },
  cloze: { label: 'Dopolni', Icon: TextCursorInput },
};

export function cardTypeLabel(type) {
  return TYPES[type]?.label || TYPES.oneway.label;
}

export function CardTypeBadge({ type, className = '' }) {
  const cardType = TYPES[type] || TYPES.oneway;
  const Icon = cardType.Icon;

  return (
    <span
      className={`card-type-badge card-type-badge--${type || 'oneway'} ${className}`.trim()}
      role="img"
      aria-label={`Vrsta kartice: ${cardType.label}`}
      title={cardType.label}
    >
      <Icon size={17} strokeWidth={2} aria-hidden="true" />
    </span>
  );
}
