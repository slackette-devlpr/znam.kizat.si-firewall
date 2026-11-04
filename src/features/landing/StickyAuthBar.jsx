import { content } from './content.js';

export function StickyAuthBar({ onSignup, onLogin }) {
  return (
    <div className="authbar">
      <div className="authbar__inner">
        <button type="button" className="btn btn--primary" onClick={onSignup}>
          {content.auth.signup}
        </button>
        <button type="button" className="btn btn--secondary" onClick={onLogin}>
          {content.auth.login}
        </button>
      </div>
    </div>
  );
}
