import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  GraduationCap,
  MessageCircle,
  Repeat,
  ScanLine,
  Share2,
} from 'lucide-react';
import { StickyAuthBar } from './StickyAuthBar.jsx';
import { AuthOverlay } from '../auth/AuthOverlay.jsx';
import { SchoolNotice } from '../auth/SchoolNotice.jsx';
import { content } from './content.js';

const featureIcons = {
  scan: ScanLine,
  repeat: Repeat,
  message: MessageCircle,
  share: Share2,
};

const featureVisuals = {
  scan: 'cards',
  repeat: 'progress',
  message: 'chat',
  share: 'avatars',
};

function FeatureVisual({ type }) {
  if (type === 'cards') {
    return (
      <span className="fvisual fvisual--cards" aria-hidden="true">
        <span className="fvisual__card fvisual__card--1" />
        <span className="fvisual__card fvisual__card--2" />
        <span className="fvisual__card fvisual__card--3" />
      </span>
    );
  }
  if (type === 'progress') {
    return (
      <span className="fvisual fvisual--progress" aria-hidden="true">
        <span className="fvisual__bar" />
        <span className="fvisual__bar" />
        <span className="fvisual__bar" />
      </span>
    );
  }
  if (type === 'chat') {
    return (
      <span className="fvisual fvisual--chat" aria-hidden="true">
        <span className="fvisual__bubble">
          <span className="fvisual__dot" />
          <span className="fvisual__dot" />
          <span className="fvisual__dot" />
        </span>
      </span>
    );
  }
  return (
    <span className="fvisual fvisual--avatars" aria-hidden="true">
      <span className="fvisual__avatar fvisual__avatar--1" />
      <span className="fvisual__avatar fvisual__avatar--2" />
      <span className="fvisual__avatar fvisual__avatar--3" />
    </span>
  );
}

// Ločilnik med sekcijami.
function AnimatedDivider() {
  return (
    <div className="divider" aria-hidden="true">
      <span className="divider__line" />
    </div>
  );
}

// Obrnljiva kartica, ki na namizju sledi miški (3D nagib).
function FlashcardDemo() {
  const [flipped, setFlipped] = useState(false);
  const cardRef = useRef(null);

  const resetTilt = () => {
    const el = cardRef.current;
    if (el) {
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    }
  };

  const onPointerMove = (e) => {
    const el = cardRef.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--ry', `${(px * 14).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${(py * -12).toFixed(2)}deg`);
  };

  return (
    <div className="demo" onPointerMove={onPointerMove} onPointerLeave={resetTilt}>
      <span className="demo__sphere demo__sphere--a" aria-hidden="true" />
      <span className="demo__sphere demo__sphere--b" aria-hidden="true" />
      <span className="demo__cube" aria-hidden="true">
        <span className="demo__cube-face demo__cube-face--front" />
        <span className="demo__cube-face demo__cube-face--back" />
        <span className="demo__cube-face demo__cube-face--right" />
        <span className="demo__cube-face demo__cube-face--left" />
        <span className="demo__cube-face demo__cube-face--top" />
        <span className="demo__cube-face demo__cube-face--bottom" />
      </span>

      <span className="demo__deck demo__deck--a" aria-hidden="true" />
      <span className="demo__deck demo__deck--b" aria-hidden="true" />

      <button
        type="button"
        className={`demo-card${flipped ? ' is-flipped' : ''}`}
        ref={cardRef}
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        aria-label={flipped ? content.demo.hintBack : content.demo.hintFlip}
      >
        <span className="demo-card__inner">
          <span className="demo-card__face demo-card__face--front">
            <span className="demo-card__tag">{content.demo.labelQuestion}</span>
            <span className="demo-card__text">{content.demo.question}</span>
            <span className="demo-card__hint">{content.demo.hintFlip}</span>
          </span>
          <span className="demo-card__face demo-card__face--back">
            <span className="demo-card__tag demo-card__tag--answer">
              {content.demo.labelAnswer}
            </span>
            <span className="demo-card__answer">{content.demo.answer}</span>
            <span className="demo-card__hint">{content.demo.hintBack}</span>
          </span>
        </span>
      </button>
    </div>
  );
}

export function LandingPage({ onAuth }) {
  const [mode, setMode] = useState(null);
  const [resetToken, setResetToken] = useState(null);
  const [schoolNotice, setSchoolNotice] = useState(false);

  // Povezava za ponastavitev gesla prispe kot ?reset=<žeton>.
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('reset');
    if (token) {
      setResetToken(token);
      const url = new URL(window.location.href);
      url.searchParams.delete('reset');
      window.history.replaceState({}, '', url);
    }
  }, []);

  // Mehko prikazovanje vsebine ob drsenju navzdol.
  useEffect(() => {
    const els = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-revealed'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -48px 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const closeAuth = () => {
    setMode(null);
    setResetToken(null);
  };

  const handleAuth = (result) => {
    setMode(null);
    setResetToken(null);
    onAuth(result);
  };

  const openSignup = () => setMode('register');

  return (
    <div className="landing">
      <header className="landing-topbar">
        <div className="landing-topbar__inner">
          <span className="landing-logo">
            <span className="landing-logo__mark" aria-hidden="true">
              <img className="landing-logo__img" src="/favicon.png" alt="" />
            </span>
            {content.logo}
          </span>
          <div className="landing-topbar__actions">
            <button type="button" className="btn btn--secondary" onClick={() => setMode('login')}>
              {content.auth.login}
            </button>
            <button type="button" className="btn btn--primary" onClick={openSignup}>
              {content.auth.signup}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero__inner">
            <div className="hero__copy">
              <span className="hero__badge">
                <GraduationCap size={18} strokeWidth={1.75} aria-hidden="true" />
                {content.hero.badge}
              </span>
              <h1 className="hero__title">
                {content.hero.titleBefore}
                <br />
                <span className="hero__title-accent">{content.hero.titleAccent}</span>
              </h1>
              <p className="hero__subtitle">{content.hero.subtitle}</p>
              <div className="hero__actions">
                <button type="button" className="btn btn--primary" onClick={openSignup}>
                  {content.hero.ctaPrimary}
                </button>
              </div>
            </div>

            <FlashcardDemo />
          </div>
        </section>

        <section className="features" id="kaj-dobis">
          <div className="landing-section">
            <p className="landing-section__eyebrow" data-reveal>
              {content.features.eyebrow}
            </p>
            <h2 className="landing-section__title" data-reveal>
              {content.features.title}
            </h2>
            <div className="features__grid">
              {content.features.items.map((f, i) => {
                const Icon = featureIcons[f.icon];
                return (
                  <article
                    className={`feature${f.featured ? ' feature--featured' : ''}`}
                    key={f.title}
                    data-reveal
                  >
                    <div className="feature__head">
                      <span className="feature__icon" aria-hidden="true">
                        <Icon size={26} strokeWidth={1.75} />
                      </span>
                      <span className="feature__num" aria-hidden="true">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <h3 className="feature__title">{f.title}</h3>
                    <p className="feature__text">{f.text}</p>
                    <FeatureVisual type={featureVisuals[f.icon]} />
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <AnimatedDivider />

        <section className="free" id="brezplacno">
          <div className="landing-section">
            <div className="free__panel" data-reveal>
              <div className="free__price-wrap">
                <span className="free__price">{content.free.price}</span>
                <span className="free__price-note">{content.free.priceNote}</span>
              </div>
              <div className="free__body">
                <h2 className="free__title">{content.free.title}</h2>
                <p className="free__text">{content.free.text}</p>
                <ul className="free__bullets">
                  {content.free.bullets.map((b) => (
                    <li key={b}>
                      <Check size={18} strokeWidth={2} aria-hidden="true" />
                      {b}
                    </li>
                  ))}
                </ul>
                <button type="button" className="btn btn--primary" onClick={openSignup}>
                  {content.free.cta}
                </button>
              </div>
            </div>
          </div>
        </section>

        <AnimatedDivider />

        <section className="closing" data-reveal>
          <div className="landing-section">
            <div className="closing__card">
              <span className="closing__orb closing__orb--a" aria-hidden="true" />
              <span className="closing__orb closing__orb--b" aria-hidden="true" />
              <span className="closing__blob" aria-hidden="true" />
              <h2 className="closing__title">{content.footer.title}</h2>
              <p className="closing__text">{content.footer.text}</p>
              <div className="closing__cta-wrap">
                <button type="button" className="btn btn--primary closing__cta" onClick={openSignup}>
                  {content.footer.cta}
                  <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer__inner">
          <div className="landing-footer__brand">
            <span className="landing-logo landing-logo--footer">
              <span className="landing-logo__mark" aria-hidden="true">
                <img className="landing-logo__img" src="/favicon.png" alt="" />
              </span>
              {content.logo}
            </span>
            <p className="landing-footer__contact">
              {content.footer.contact}{' '}
              <a href={`mailto:${content.footer.email}`}>{content.footer.email}</a>
            </p>
          </div>
          <p className="landing-footer__credits">
            {content.footer.credit}{' '}
            <a href={content.footer.instituteUrl} target="_blank" rel="noopener noreferrer">
              {content.footer.institute}
            </a>
          </p>
        </div>
        <p className="landing-footer__copyright">
          © {new Date().getFullYear()} {content.logo}. {content.footer.copyright}
        </p>
      </footer>

      <StickyAuthBar
        onSignup={() => setMode('register')}
        onLogin={() => setMode('login')}
      />
      {(mode || resetToken) && (
        <AuthOverlay
          mode={resetToken ? 'reset' : mode}
          resetToken={resetToken || undefined}
          onClose={closeAuth}
          onSchoolNotAllowed={() => {
            setMode(null);
            setSchoolNotice(true);
          }}
          onAuth={handleAuth}
        />
      )}
      {schoolNotice && <SchoolNotice onClose={() => setSchoolNotice(false)} />}
    </div>
  );
}
