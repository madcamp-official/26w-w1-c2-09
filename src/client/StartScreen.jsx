import { SOLO_MODES } from '../game/modes.js';
import { GameCatalog } from './GameCatalog.jsx';
import { GameIntro } from './GameIntro.jsx';
import { GamePreferences } from './GamePreferences.jsx';

export function StartScreen({
  nickname, onNicknameChange, backgroundId, onBackgroundChange,
  mode, onModeChange, onBack, onStart, onHelp, busy, error, children,
}) {
  if (!mode) {
    return (
      <GameCatalog title="혼자 하기" id="solo-catalog" modes={SOLO_MODES} featuredModeId="chase" onSelect={onModeChange}
        action={<button type="button" className="button catalog-secondary" onClick={onHelp}>
          게임 방법
        </button>} />
    );
  }

  return (
    <GameIntro mode={mode} background={mode.direct ? undefined : backgroundId} onBack={onBack} busy={busy}
      setup={<form className="intro-setup lobby-form" onSubmit={(event) => { event.preventDefault(); onStart(); }}>
        {!mode.direct && <>
          <div className="catalog-field">
            <label htmlFor="player-nickname">닉네임</label>
            <input id="player-nickname" name="nickname" value={nickname}
              onChange={(event) => onNicknameChange(event.target.value)} autoComplete="nickname"
              placeholder="닉네임" minLength={2} maxLength={20}
              aria-describedby={error ? 'start-error' : undefined} required disabled={busy} />
          </div>
          <GamePreferences backgroundId={backgroundId} onBackgroundChange={onBackgroundChange} />
        </>}
        {error && <p id="start-error" className="form-error" role="alert">{error}</p>}
        <div className="intro-buttons">
          <button className="intro-start" disabled={busy}>{busy ? '준비 중…' : '게임 시작'}</button>
          <button type="button" className="intro-link" onClick={onHelp}>게임 방법</button>
        </div>
      </form>}>
      {children}
    </GameIntro>
  );
}
