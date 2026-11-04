import { useEffect, useRef, useState } from 'react';
import { ChevronRight, KeyRound, LogOut, Sparkles, Trash2 } from 'lucide-react';
import { Sheet, SheetCloseButton, useSheetClose } from '../../shared/components/Sheet.jsx';
import { Field } from '../../shared/components/Field.jsx';
import { Dialog } from '../../shared/components/Dialog.jsx';
import { api } from '../../shared/lib/api.js';
import { hoursLabel } from '../../shared/lib/utils.js';
import {
  TOKEN_CAP,
  TOKEN_START,
  TOKEN_DAILY,
  TUTOR_COST,
  EXTRACT_COST,
} from '../../shared/content.js';

const MODAL_CLOSE_MS = 200;

// Pogovorno okno o zasebnosti. Vizualno se zgleduje po obvestilu
// »Tvoje šole še ni v Znam« (auth-card), da je skladno s preostalo aplikacijo.
function PrivacyModal({ onClose }) {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const timerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    timerRef.current = window.setTimeout(() => onCloseRef.current(), MODAL_CLOSE_MS);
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
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // requestClose uporablja samo reference — varno ujeti prvo vrednost.
  }, []);

  return (
    <div
      className={`auth-overlay${closing ? ' auth-overlay--closing' : ''}`}
      onClick={requestClose}
    >
      <div
        className={`auth-card${closing ? ' auth-card--closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Zasebnost"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="auth-card__title auth-card__title--no-close">Zasebnost</h2>

        <div className="settings-privacy">
          <div>
            <h3>Upravljavec in kontakt</h3>
            <p>
              Upravljavec osebnih podatkov je Kokaljev inštitut za aplikativno tehnologijo,
              Ulica Franca Mlakarja 9. Za vprašanja ali uveljavljanje pravic piši na{' '}
              <a href="mailto:info@kizat.si">info@kizat.si</a> ali pokliči{' '}
              <a href="tel:+38640888841">040 888 841</a>.
            </p>
          </div>

          <div>
            <h3>Podatki, ki jih obdelujemo</h3>
            <p>
              Obdelujemo tvoj e-poštni naslov, zgoščeno geslo, stanje kreditov, komplete in
              kartice, pogovore s tutorjem ter besedilo in slike, ki jih pošlješ. Za prijavo
              uporabljamo nujni piškotek seje, ki velja največ 14 dni. IP-naslov uporabljamo
              za omejevanje zahtev; rok hrambe teh tehničnih zapisov ni določen.
            </p>
          </div>

          <div>
            <h3>Zakaj in s kom jih delimo</h3>
            <p>
              Podatke uporabljamo za delovanje računa in učnih funkcij, izmenjavo kompletov
              ter varnost storitve. Storitev gostuje na Vercel, podatkovna baza Neon pa je v
              Frankfurtu. Potrditvena e-pošta se pošilja prek ponudnika SMTP, nastavljenega
              za storitev.
            </p>
            <p>
              Besedilo in slike, ki jih pošlješ Tutorju ali pretvorbi slik v kartice, ter
              ustvarjeni odgovori obdeluje DeepSeek v mestu Hangzhou na Kitajskem. Po
              podatkih upravljavca se vhodni in izhodni podatki uporabljajo tudi za učenje
              modelov DeepSeek. Ne pošiljaj podatkov, ki jih ne želiš deliti s tem ponudnikom.
              Podatki se prenesejo iz Evropskega gospodarskega prostora na Kitajsko; podrobnosti
              o pravni podlagi in varovalkah za ta prenos mora potrditi upravljavec.
            </p>
          </div>

          <div>
            <h3>Hramba in izbris</h3>
            <p>
              Podatki računa in vsebine ostanejo shranjeni, dokler ne izbrišeš računa.
              Izbris računa odstrani povezane podatke iz aplikacijske baze; e-poštni naslov
              se trajno ohrani na seznamu blokiranih naslovov, da preprečimo ponovno
              registracijo. Varnostnih kopij trenutno ne hranimo.
            </p>
            <p>
              Upravljavec ne more zagotoviti izbrisa podatkov, ki jih je DeepSeek že uporabil
              za učenje; rok njihove hrambe pri ponudniku ni znan.
            </p>
          </div>

          <div>
            <h3>Tvoje pravice</h3>
            <p>
              Zahtevaš lahko dostop do svojih osebnih podatkov, popravek, izbris, omejitev
              obdelave ali ugovarjaš obdelavi; v primerih, ki jih določa zakon, lahko
              zahtevaš tudi prenosljivost podatkov. Če obdelava temelji na tvoji privolitvi,
              jo lahko kadar koli prekličeš. Račun lahko izbrišeš v razdelku »Nevarno
              območje«, za druge zahteve pa piši na zgornji kontakt. Imaš tudi pravico do
              pritožbe pri{' '}
              <a href="https://www.ip-rs.si/" target="_blank" rel="noreferrer">
                Informacijskem pooblaščencu Republike Slovenije
              </a>
              .
            </p>
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn--primary" onClick={requestClose}>
            Zapri
          </button>
        </div>
      </div>
    </div>
  );
}

function PasswordSheet({ onClose, onToast }) {
  return (
    <Sheet title="Spremeni geslo" onClose={onClose}>
      <PasswordForm onClose={onClose} onToast={onToast} />
    </Sheet>
  );
}

function PasswordForm({ onClose, onToast }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const close = useSheetClose();

  const canSave = current.trim() !== '' && next.trim() !== '' && next === repeat && !saving;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (next.length < 8) {
      setError('Novo geslo mora imeti vsaj 8 znakov.');
      return;
    }
    if (next !== repeat) {
      setError('Gesli se ne ujemata.');
      return;
    }
    setSaving(true);
    try {
      await api('POST', '/auth/change-password', {
        currentPassword: current,
        newPassword: next,
      });
      onToast('Geslo spremenjeno.');
      if (close) close();
      else onClose();
    } catch (err) {
      setError(err.message || 'Gesla ni bilo mogoče spremeniti.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="pwsheet" onSubmit={submit}>
      <Field
        id="pw-current"
        label="Trenutno geslo"
        type="password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        autoFocus
      />
      <Field
        id="pw-new"
        label="Novo geslo"
        type="password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
      />
      <Field
        id="pw-repeat"
        label="Ponovi novo geslo"
        type="password"
        value={repeat}
        onChange={(e) => setRepeat(e.target.value)}
      />
      {error && <p className="pwsheet__error">{error}</p>}
      <div className="form-actions">
        <SheetCloseButton className="btn btn--secondary" onClose={onClose}>
          Prekliči
        </SheetCloseButton>
        <button type="submit" className="btn btn--primary" disabled={!canSave}>
          {saving ? 'Shranjujem …' : 'Shrani'}
        </button>
      </div>
    </form>
  );
}

export function SettingsPage({
  email,
  tokens,
  nextTopUpHours,
  theme,
  onToggleTheme,
  soundsEnabled,
  onToggleSounds,
  onToast,
  onSignOut,
}) {
  const [pwOpen, setPwOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api('POST', '/auth/delete');
      setDeleteOpen(false);
      onSignOut();
    } catch (err) {
      setDeleting(false);
      onToast(err.message || 'Računa ni bilo mogoče izbrisati.');
    }
  };

  return (
    <div className="page page-settings">
      <section className="settings-section">
        <h2 className="settings-section__title">Splošno</h2>
        <div className="settings-card">
          <div className="settings-row">
            <span className="settings-row__title">Temni način</span>
            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              className={`switch${theme === 'dark' ? ' switch--on' : ''}`}
              onClick={onToggleTheme}
              aria-label="Temni način"
            >
              <span className="switch__thumb" />
            </button>
          </div>
          <div className="settings-row">
            <span className="settings-row__title">Zvočni učinki</span>
            <button
              type="button"
              role="switch"
              aria-checked={soundsEnabled}
              className={`switch${soundsEnabled ? ' switch--on' : ''}`}
              onClick={onToggleSounds}
              aria-label="Zvočni učinki"
            >
              <span className="switch__thumb" />
            </button>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2 className="settings-section__title">Račun</h2>
        <div className="settings-card">
          <div className="settings-row">
            <span className="settings-row__title">E-pošta</span>
            <span className="settings-row__value">{email}</span>
          </div>
          <button type="button" className="settings-row settings-row--action" onClick={() => setPwOpen(true)}>
            <span className="settings-row__title">Spremeni geslo</span>
            <KeyRound size={20} strokeWidth={1.75} aria-hidden="true" className="settings-row__icon" />
          </button>
          <button type="button" className="settings-row settings-row--action" onClick={onSignOut}>
            <span className="settings-row__title">Odjava</span>
            <LogOut size={20} strokeWidth={1.75} aria-hidden="true" className="settings-row__icon" />
          </button>
        </div>
      </section>

      <section className="settings-section">
        <h2 className="settings-section__title settings-section__title--ai">
          <Sparkles
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="settings-section__title-icon"
          />
          AI krediti
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <span className="settings-row__title">Na voljo</span>
            <span className="settings-row__value">
              {tokens} od {TOKEN_CAP}
            </span>
          </div>
          <div className="settings-row">
            <span className="settings-row__title">Naslednjih +6 kreditov</span>
            <span className="settings-row__value">{hoursLabel(nextTopUpHours)}</span>
          </div>
        </div>
        <div className="settings-note">
          <p>
            Vsak nov račun dobi {TOKEN_START} kreditov. Vsak dan prejmeš {TOKEN_DAILY}{' '}
            kreditov, skupaj pa jih imaš lahko največ {TOKEN_CAP}.
          </p>
          <p>
            Sporočilo tutorju porabi {TUTOR_COST} kredit, pretvorba slike v flashcarde pa{' '}
            {EXTRACT_COST} kredita.
          </p>
        </div>
      </section>

      <section className="settings-section">
        <h2 className="settings-section__title">Zasebnost</h2>
        <div className="settings-card">
          <button
            type="button"
            className="settings-row settings-row--action"
            onClick={() => setPrivacyOpen(true)}
            aria-haspopup="dialog"
          >
            <span className="settings-row__title">Preberi o zasebnosti</span>
            <ChevronRight
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="settings-row__icon"
            />
          </button>
        </div>
      </section>

      <section className="settings-section">
        <h2 className="settings-section__title">Nevarno območje</h2>
        <button type="button" className="btn btn--danger btn--full" onClick={() => setDeleteOpen(true)}>
          <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
          Izbriši račun
        </button>
      </section>

      {pwOpen && <PasswordSheet onClose={() => setPwOpen(false)} onToast={onToast} />}

      {privacyOpen && <PrivacyModal onClose={() => setPrivacyOpen(false)} />}

      {deleteOpen && (
        <Dialog
          title="Izbriši račun?"
          description="To bo trajno izbrisalo tvoj račun. Pozor: s tem e-poštnim naslovom ne boš mogel več ustvariti novega računa."
          confirmLabel={deleting ? 'Brišem …' : 'Izbriši račun'}
          cancelLabel="Prekliči"
          danger
          onConfirm={confirmDelete}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </div>
  );
}
