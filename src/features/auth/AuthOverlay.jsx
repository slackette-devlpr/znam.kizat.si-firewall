import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AuthStepContent } from './AuthStepContent.jsx';

// Omejitve ponovnega pošiljanja kode (usklajeno s strežnikom).
const RESEND_COOLDOWN_SEC = 20;
const MAX_RESENDS = 2;
const CLOSE_MS = 200; // trajanje animacije zapiranja

// Pošlje JSON na API in vrne telo; ob napaki vrže Error z uporabniku prijaznim sporočilom.
async function post(path, body) {
  const res = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'include',
  });
  if (!res.ok) {
    let message = 'Prišlo je do napake. Poskusi znova.';
    let code = null;
    try {
      const data = await res.json();
      if (data && data.error) message = data.error;
      if (data && data.code) code = data.code;
    } catch {
      /* telo ni JSON */
    }
    const err = new Error(message);
    err.code = code;
    throw err;
  }
  return res.json();
}

export function AuthOverlay({ mode, resetToken, onClose, onAuth, onSchoolNotAllowed }) {
  const isRegister = mode === 'register';
  const isReset = mode === 'reset';

  const [step, setStep] = useState(isReset ? 'reset' : isRegister ? 'email' : 'login');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendCount, setResendCount] = useState(0);
  const [registrationToken, setRegistrationToken] = useState('');
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const timeoutRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const resetError = () => setError('');

  // Odštevalnik 20 s za ponovno pošiljanje kode.
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Zapiranje z animacijo (X, klik zunaj, Escape, uspešna prijava/registracija).
  const requestClose = (afterClose) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    timeoutRef.current = window.setTimeout(() => {
      if (afterClose) afterClose();
      else onCloseRef.current();
    }, CLOSE_MS);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
    // requestClose uporablja samo reference — varno ujeti prvo vrednost.
  }, []);

  const requestCode = (targetEmail) => post('/auth/register', { email: targetEmail });

  const submitEmail = async (e) => {
    e.preventDefault();
    resetError();
    if (!email.trim()) {
      setError('Vnesi svoj e-poštni naslov.');
      return;
    }
    setBusy(true);
    try {
      await requestCode(email.trim());
      setSentTo(email.trim());
      setResendCount(0);
      setResendCooldown(RESEND_COOLDOWN_SEC);
      setStep('code');
    } catch (err) {
      if (err.code === 'school_not_allowed') {
        requestClose(() => onSchoolNotAllowed?.());
        return;
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (e) => {
    e.preventDefault();
    resetError();
    if (code.trim().length !== 6) {
      setError('Vnesi 6-mestno kodo.');
      return;
    }
    setBusy(true);
    try {
      const result = await post('/auth/verify', { email: sentTo || email.trim(), code: code.trim() });
      setRegistrationToken(result.registrationToken);
      setStep('password');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = async (e) => {
    e.preventDefault();
    resetError();
    if (password.length < 8) {
      setError('Geslo mora imeti vsaj 8 znakov.');
      return;
    }
    if (password !== repeat) {
      setError('Gesli se ne ujemata.');
      return;
    }
    setBusy(true);
    try {
      const result = await post('/auth/complete', {
        registrationToken,
        password,
      });
      requestClose(() => onAuth(result));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitLogin = async (e) => {
    e.preventDefault();
    resetError();
    if (!email.trim() || !password) {
      setError('Vnesi e-poštni naslov in geslo.');
      return;
    }
    setBusy(true);
    try {
      const result = await post('/auth/login', { email: email.trim(), password });
      requestClose(() => onAuth(result));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitForgot = async (e) => {
    e.preventDefault();
    resetError();
    if (!email.trim()) {
      setError('Vnesi svoj e-poštni naslov.');
      return;
    }
    setBusy(true);
    try {
      await post('/auth/forgot-password', { email: email.trim() });
      setSentTo(email.trim());
      setStep('forgot-sent');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (e) => {
    e.preventDefault();
    resetError();
    if (password.length < 8) {
      setError('Geslo mora imeti vsaj 8 znakov.');
      return;
    }
    if (password !== repeat) {
      setError('Gesli se ne ujemata.');
      return;
    }
    setBusy(true);
    try {
      const result = await post('/auth/reset-password', { token: resetToken, password });
      requestClose(() => onAuth(result));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    resetError();
    setBusy(true);
    try {
      await requestCode(sentTo || email.trim());
      setError('');
      setResendCount((c) => c + 1);
      setResendCooldown(RESEND_COOLDOWN_SEC);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const title =
    step === 'email'
      ? 'Registracija'
      : step === 'code'
        ? 'Preveri svojo e-pošto'
        : step === 'password'
          ? 'Nastavi geslo'
          : step === 'forgot'
            ? 'Pozabljeno geslo'
            : step === 'forgot-sent'
              ? 'Preveri svojo e-pošto'
              : step === 'reset'
                ? 'Nastavi novo geslo'
                : 'Prijava';

  return (
    <div className={`auth-overlay${closing ? ' auth-overlay--closing' : ''}`}>
      <div
        className={`auth-card${closing ? ' auth-card--closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button
          type="button"
          className="auth-card__close"
          onClick={() => requestClose()}
          aria-label="Zapri"
        >
          <X size={24} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <h1 className="auth-card__title">{title}</h1>

        <AuthStepContent
          step={step}
          email={email}
          setEmail={setEmail}
          code={code}
          setCode={setCode}
          password={password}
          setPassword={setPassword}
          repeat={repeat}
          setRepeat={setRepeat}
          sentTo={sentTo}
          error={error}
          busy={busy}
          resendCooldown={resendCooldown}
          resendCount={resendCount}
          maxResends={MAX_RESENDS}
          submitEmail={submitEmail}
          submitCode={submitCode}
          submitPassword={submitPassword}
          submitLogin={submitLogin}
          submitForgot={submitForgot}
          submitReset={submitReset}
          resendCode={resendCode}
          resetError={resetError}
          setStep={setStep}
        />
      </div>
    </div>
  );
}
