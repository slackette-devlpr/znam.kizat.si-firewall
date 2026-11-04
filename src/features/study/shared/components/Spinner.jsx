// Edini vrtljivi krog za nalaganje v aplikaciji.
// Velikosti: 'sm' (majhen, v vrstici) in 'md' (navaden, 28 px).
// Z `label` se ob krogu pokaže še kratek napis; `decorative` skrije oznako
// za bralnike zaslona, ko je pomen razviden že iz okolice.
export function Spinner({ size = 'md', label, decorative = false }) {
  return (
    <span
      className="spinner"
      role={decorative ? undefined : 'status'}
      aria-label={decorative ? undefined : label || 'Nalaganje'}
    >
      <span className={`spinner__ring spinner__ring--${size}`} aria-hidden="true" />
      {label && <span className="spinner__label">{label}</span>}
    </span>
  );
}
