import { ChevronLeft, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

function AuthPasswordInput({ id, label, value, onChange, autoFocus }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="auth-password">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          className="field__input"
          value={value}
          onChange={onChange}
          autoComplete="off"
          autoFocus={autoFocus}
        />
        <button
          type="button"
          className="auth-password__toggle"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Skrij geslo' : 'Pokaži geslo'}
        >
          {show ? (
            <EyeOff size={20} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Eye size={20} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

export function AuthStepContent({
  step, email, setEmail, code, setCode, password, setPassword, repeat, setRepeat,
  sentTo, error, busy, resendCooldown, resendCount, maxResends, submitEmail,
  submitCode, submitPassword, submitLogin, submitForgot, submitReset, resendCode,
  resetError, setStep,
}) {
  return (
    <>
        {step === 'email' && (
          <form onSubmit={submitEmail} noValidate>
            <p className="auth-card__desc">
              Vnesi svoj šolski e-poštni naslov. Poslali ti bomo kodo za potrditev.
            </p>
            <div className="field">
              <label className="field__label" htmlFor="auth-email">
                Šolski e-poštni naslov
              </label>
              <input
                id="auth-email"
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
                {busy ? 'Pošiljam …' : 'Pošlji kodo'}
              </button>
            </div>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={submitCode} noValidate>
            <p className="auth-card__desc">
              Kodo smo poslali na <strong>{sentTo || email}</strong>. Vnesi jo spodaj.
            </p>
            <div className="field">
              <label className="field__label" htmlFor="auth-code">
                Koda
              </label>
              <input
                id="auth-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="field__input auth-card__code"
                placeholder="••••••"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
                autoFocus
              />
            </div>
            {error && <p className="auth-card__error">{error}</p>}
            <div className="form-actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  resetError();
                  setCode('');
                  setStep('email');
                }}
              >
                Nazaj
              </button>
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Preverjam …' : 'Potrdi kodo'}
              </button>
            </div>
            <button
              type="button"
              className="auth-card__link"
              onClick={resendCode}
              disabled={busy || resendCooldown > 0 || resendCount >= maxResends}
            >
              {resendCount >= maxResends
                ? 'Doseženo največje število pošiljanj'
                : resendCooldown > 0
                  ? `Pošlji novo kodo (${resendCooldown} s)`
                  : 'Pošlji novo kodo'}
            </button>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={submitPassword} noValidate>
            <p className="auth-card__desc">
              Izberi geslo za svoj račun. Potrebuješ vsaj 8 znakov.
            </p>
            <AuthPasswordInput
              id="auth-pw"
              label="Geslo"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
            <AuthPasswordInput
              id="auth-pw-repeat"
              label="Ponovi geslo"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
            {error && <p className="auth-card__error">{error}</p>}
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Ustvarjam …' : 'Ustvari račun'}
              </button>
            </div>
          </form>
        )}

        {step === 'login' && (
          <form onSubmit={submitLogin} noValidate>
            <p className="auth-card__desc">Prijavi se s svojim e-poštnim naslovom in geslom.</p>
            <div className="field">
              <label className="field__label" htmlFor="auth-login-email">
                E-poštni naslov
              </label>
              <input
                id="auth-login-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                className="field__input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
            <AuthPasswordInput
              id="auth-login-pw"
              label="Geslo"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {error && <p className="auth-card__error">{error}</p>}
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Prijavljam …' : 'Prijavi se'}
              </button>
            </div>
            <button
              type="button"
              className="auth-card__link"
              onClick={() => {
                resetError();
                setPassword('');
                setStep('forgot');
              }}
            >
              Pozabljeno geslo?
            </button>
          </form>
        )}

        {step === 'forgot' && (
          <form onSubmit={submitForgot} noValidate>
            <p className="auth-card__desc">
              Vnesi svoj e-poštni naslov in poslali ti bomo povezavo za ponastavitev gesla.
            </p>
            <div className="field">
              <label className="field__label" htmlFor="auth-forgot-email">
                E-poštni naslov
              </label>
              <input
                id="auth-forgot-email"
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
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  resetError();
                  setEmail('');
                  setStep('login');
                }}
              >
                Nazaj
              </button>
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Pošiljam …' : 'Pošlji povezavo'}
              </button>
            </div>
          </form>
        )}

        {step === 'forgot-sent' && (
          <div>
            <p className="auth-card__desc">
              Če račun s tem e-poštnim naslovom obstaja, smo nanj poslali povezavo za
              ponastavitev gesla. Povezava velja 30 minut.
            </p>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  resetError();
                  setEmail('');
                  setStep('login');
                }}
              >
                Nazaj na prijavo
              </button>
            </div>
          </div>
        )}

        {step === 'reset' && (
          <form onSubmit={submitReset} noValidate>
            <p className="auth-card__desc">
              Izberi novo geslo za svoj račun. Potrebuješ vsaj 8 znakov.
            </p>
            <AuthPasswordInput
              id="auth-reset-pw"
              label="Novo geslo"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
            <AuthPasswordInput
              id="auth-reset-pw-repeat"
              label="Ponovi geslo"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
            {error && <p className="auth-card__error">{error}</p>}
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Shranjujem …' : 'Shrani novo geslo'}
              </button>
            </div>
          </form>
        )}

        {(step === 'login' || step === 'email') &&
          (step === 'login' ? (
            <button
              type="button"
              className="auth-card__switch"
              onClick={() => {
                resetError();
                setStep('email');
              }}
            >
              <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              Nimaš še računa? Registriraj se
            </button>
          ) : (
            <button
              type="button"
              className="auth-card__switch"
              onClick={() => {
                resetError();
                setStep('login');
              }}
            >
              <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              Že imaš račun? Prijavi se
            </button>
          ))}

    </>
  );
}
