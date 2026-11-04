// Skeletni zasloni med nalaganjem (namesto vrtljivega kroga).
// 'app' — glavna aplikacija (seznam kompletov), 'landing' — ciljna stran.
// Postavitev uporablja iste razrede kot pravi zasloni, da se dimenzije ujemajo.
import { readSkeletonCount } from '../lib/utils.js';
import { nav } from '../content.js';
import { content as landingContent } from '../../../landing/content.js';
import { GraduationCap, Layers, Plus, Settings, Sparkles, Bot } from 'lucide-react';
import { DeckCard } from '../../decks/components/DeckCard.jsx';

const navIcons = {
  layers: Layers,
  bot: Bot,
  settings: Settings,
};

function AppSkeleton() {
  const count = readSkeletonCount('znam_deck_count', 4);
  return (
    <div className="app app-loading" role="status" aria-label="Nalagam">
      <header className="apptopbar">
        <div className="apptopbar__inner">
          <div className="apptopbar__left">
            <span className="landing-logo">
              <span className="landing-logo__mark" aria-hidden="true">
                <img className="landing-logo__img" src="/favicon.png" alt="" />
              </span>
              <span className="skeleton--text" aria-hidden="true">znam.kizat.si</span>
            </span>
          </div>
          <span className="token-badge app-loading__tokens" aria-hidden="true">
            <Sparkles className="skeleton-icon" size={16} strokeWidth={1.75} />
            <span className="skeleton--text">40/40</span>
          </span>
        </div>
      </header>
      <main className="app__main">
        <div className="page">
          <div className="page-head">
            <h1 className="page-title">
              <span className="skeleton--text" aria-hidden="true">Tvoji Kompleti</span>
            </h1>
            <span className="btn btn--secondary app-loading__button" aria-hidden="true">
              <Plus className="skeleton-icon" size={20} strokeWidth={2} />
              Nov komplet
            </span>
          </div>
          {count === 0 ? (
            <div className="empty">
              <Layers className="skeleton-icon" size={40} strokeWidth={1.75} aria-hidden="true" />
              <p className="empty__text">
                <span className="skeleton--text" aria-hidden="true">
                  Nimaš še nobenega kompleta. Ustvari prvega.
                </span>
              </p>
            </div>
          ) : (
            <ul className="decklist">
              {Array.from({ length: count }).map((_, i) => (
                <li key={i}>
                  <DeckCard
                    deck={{ name: '', cards: [], color: null }}
                    skeleton
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <nav className="tabbar" aria-hidden="true">
        <span className="tabbar__indicator" />
        {nav.map((item) => {
          const Icon = navIcons[item.icon];
          return (
            <span key={item.id} className="tabbar__item">
              <Icon className="skeleton-icon" size={24} strokeWidth={1.75} aria-hidden="true" />
              <span className="skeleton--text">{item.label}</span>
            </span>
          );
        })}
      </nav>
    </div>
  );
}

function LandingSkeleton() {
  return (
    <div className="landing landing-skeleton" role="status" aria-label="Nalagam">
      <header className="landing-topbar">
        <div className="landing-topbar__inner">
          <span className="landing-logo">
            <span className="landing-logo__mark" aria-hidden="true">
              <img className="landing-logo__img" src="/favicon.png" alt="" />
            </span>
            <span className="skeleton--text" aria-hidden="true">{landingContent.logo}</span>
          </span>
          <div className="landing-topbar__actions">
            <span className="btn btn--secondary landing-skeleton__btn" aria-hidden="true">
              {landingContent.auth.login}
            </span>
            <span className="btn btn--primary landing-skeleton__btn" aria-hidden="true">
              {landingContent.auth.signup}
            </span>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero__inner">
            <div className="hero__copy">
              <span className="hero__badge">
                <GraduationCap className="skeleton-icon" size={18} strokeWidth={1.75} aria-hidden="true" />
                <span className="skeleton--text" aria-hidden="true">
                  {landingContent.hero.badge}
                </span>
              </span>
              <h1 className="hero__title">
                <span className="skeleton--text" aria-hidden="true">
                  {landingContent.hero.titleBefore}
                </span>
                <br />
                <span className="hero__title-accent skeleton--text" aria-hidden="true">
                  {landingContent.hero.titleAccent}
                </span>
              </h1>
              <p className="hero__subtitle">
                <span className="skeleton--text" aria-hidden="true">
                  {landingContent.hero.subtitle}
                </span>
              </p>
              <div className="hero__actions">
                <span className="btn btn--primary" aria-hidden="true">
                  {landingContent.hero.ctaPrimary}
                </span>
              </div>
            </div>
            <div className="demo" aria-hidden="true">
              <span className="skeleton landing-skeleton__demo" />
            </div>
          </div>
        </section>
      </main>

      <div className="authbar" aria-hidden="true">
        <div className="authbar__inner">
          <span className="btn btn--primary">{landingContent.auth.signup}</span>
          <span className="btn btn--secondary">{landingContent.auth.login}</span>
        </div>
      </div>
    </div>
  );
}

export function LoadingScreen({ variant = 'app' }) {
  return variant === 'landing' ? <LandingSkeleton /> : <AppSkeleton />;
}
