import { Layers, Bot, Settings } from 'lucide-react';
import { nav } from '../content.js';

const icons = {
  layers: Layers,
  bot: Bot,
  settings: Settings,
};

export function BottomPillNav({ page, onNavigate }) {
  const activeIndex = Math.max(
    0,
    nav.findIndex((item) => item.id === page)
  );

  return (
    <nav className="tabbar" aria-label="Glavna navigacija">
      <span
        className="tabbar__indicator"
        style={{ transform: `translateX(${activeIndex * 100}%)` }}
        aria-hidden="true"
      />
      {nav.map((item) => {
        const Icon = icons[item.icon];
        const active = page === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`tabbar__item${active ? ' tabbar__item--active' : ''}`}
            onClick={() => onNavigate(item.id)}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
            <span className="tabbar__label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
