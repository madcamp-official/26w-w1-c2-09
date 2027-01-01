import { CircleHelp, Play } from 'lucide-react';
import { SOLO_MODES } from '../game/modes.js';
import { GameCatalog } from './GameCatalog.jsx';
import { GamePreferences } from './GamePreferences.jsx';

export function StartScreen({
  nickname, onNicknameChange, backgroundId, onBackgroundChange, characterId, onCharacterChange,
  mode, onModeChange, onStart, onHelp, busy, error, children,
}) {
  return (
    <GameCatalog title="혼자 하기" id="solo-catalog" modes={SOLO_MODES} featuredModeId="chase" selected={mode.id}
      onSelect={onModeChange} busy={busy}
      action={<button type="button" className="button catalog-secondary" onClick={onHelp}>
        <CircleHelp size={17} /> 게임 방법
      </button>}
      setup={<form className="catalog-setup lobby-form" onSubmit={(event) => { event.preventDefault(); onStart(); }}>
        <div className="catalog-setup-heading">
          <h2>{mode.name}</h2>
          <p>{mode.detail}</p>
        </div>
        <div className="catalog-field">
          <label htmlFor="player-nickname">닉네임</label>
          <input id="player-nickname" name="nickname" value={nickname}
            onChange={(event) => onNicknameChange(event.target.value)} autoComplete="nickname"
            placeholder="예: 모찌집사" minLength={2} maxLength={20}
            aria-describedby={error ? 'start-error' : undefined} required disabled={busy} />
        </div>
        {error && <p id="start-error" className="form-error" role="alert">{error}</p>}
        <GamePreferences backgroundId={backgroundId} onBackgroundChange={onBackgroundChange}
          characterId={characterId} onCharacterChange={onCharacterChange} busy={busy} />
        <button className="button button-primary catalog-primary" disabled={busy}>
          <Play size={17} fill="currentColor" /> {busy ? '준비 중…' : '게임 시작'}
        </button>
      </form>}>
      {children}
    </GameCatalog>
  );
}
