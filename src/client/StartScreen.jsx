import { PETTING_MODES, SOLO_MODES } from '../game/modes.js';
import { CatalogArtwork } from './CatalogArtwork.jsx';
import { GameCatalog } from './GameCatalog.jsx';
import { GameIntro } from './GameIntro.jsx';
import { GamePreferences } from './GamePreferences.jsx';

const PETTING = {
  id: PETTING_MODES[0].id,
  name: '쓰다듬기',
  art: 'petting',
  detail: `들키지 않게 고양이를 쓰다듬어요. ${PETTING_MODES.map(({ tab }) => tab).join(', ')} 모드가 있어요.`,
};
const OTHER_GAMES = SOLO_MODES.filter(({ tab }) => !tab);

function PettingModePicker({ modeId, onChange, disabled }) {
  return (
    <fieldset className="mode-picker" disabled={disabled}>
      <legend>모드</legend>
      {PETTING_MODES.map(({ id, tab }) => (
        <label key={id} className="mode-option">
          <input type="radio" name="petting-mode" value={id} checked={id === modeId} onChange={() => onChange(id)} />
          <span className="mode-option-art"><CatalogArtwork modeId={id} /></span>
          <span>{tab}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function StartScreen({
  nickname, onNicknameChange, backgroundId, onBackgroundChange,
  mode, onOpen, onModeChange, onBack, onStart, onHelp, busy, error, children,
}) {
  if (!mode) {
    return (
      <GameCatalog title="혼자 하기" id="solo-catalog" modes={OTHER_GAMES} featured={PETTING} onSelect={onOpen}
        action={<button type="button" className="button catalog-secondary" onClick={onHelp}>
          게임 방법
        </button>} />
    );
  }

  return (
    <GameIntro mode={mode} title={mode.tab ? PETTING.name : mode.name} background={mode.direct ? undefined : backgroundId} onBack={onBack} busy={busy}
      setup={<form className="intro-setup lobby-form" onSubmit={(event) => { event.preventDefault(); onStart(); }}>
        {mode.tab && <PettingModePicker modeId={mode.id} onChange={onModeChange} disabled={busy} />}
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
        </div>
      </form>}>
      {children}
    </GameIntro>
  );
}
