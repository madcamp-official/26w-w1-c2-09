import { villageName } from '../game/villageName.js';
import { SOLO_MODES, modesInGroup } from '../game/modes.js';
import { CatalogArtwork } from './CatalogArtwork.jsx';
import { GameCatalog } from './GameCatalog.jsx';
import { CatTurntable } from './CatTurntable.jsx';
import { GameIntro } from './GameIntro.jsx';
import { GamePreferences } from './GamePreferences.jsx';
import { findParkCat, parkCats } from './parkCats.js';

const PETTING_MODES = modesInGroup('petting');
const PETTING = {
  id: PETTING_MODES[0].id,
  name: PETTING_MODES[0].name,
  art: 'petting',
  detail: `들키지 않게 고양이를 쓰다듬어요. ${PETTING_MODES.map(({ tab }) => tab).join(', ')} 모드가 있어요.`,
};
// 묶인 모드는 첫 모드만 카드로 보여준다.
const VILLAGE = SOLO_MODES.find(({ id }) => id === 'skytrail');
const OTHER_GAMES = SOLO_MODES.filter(({ id, group }) => id !== VILLAGE.id && group !== 'petting'
  && (!group || modesInGroup(group)[0].id === id));

// 낮은 화면에서도 안내와 아래 버튼이 함께 보이도록 안내가 뜰 때 그 자리로 옮긴다.
const showError = (element) => element?.scrollIntoView({ block: 'center' });

// 모드가 둘뿐이면 그림이 같아서 이름만 보여준다.
function ModePicker({ mode, onChange, disabled }) {
  const modes = modesInGroup(mode.group);
  const pair = modes.length === 2;
  return (
    <fieldset className={pair ? 'mode-picker mode-picker--pair' : 'mode-picker'} disabled={disabled}>
      <legend>모드</legend>
      {modes.map(({ id, tab }) => (
        <label key={id} className="mode-option">
          <input type="radio" name="solo-mode" value={id} checked={id === mode.id} onChange={() => onChange(id)} />
          {!pair && <span className="mode-option-art"><CatalogArtwork modeId={id} /></span>}
          <span>{tab}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function StartScreen({
  nickname, onNicknameChange, backgroundId, onBackgroundChange,
  parkPin, onParkPinChange, parkCat, onParkCatChange,
  mode, onOpen, onModeChange, onBack, backLabel, onStart, onHelp, busy, error, children,
}) {
  if (!mode) {
    return (
      <GameCatalog title="혼자 하기" id="solo-catalog" modes={[PETTING, ...OTHER_GAMES]} featured={VILLAGE} onSelect={onOpen}
        action={<button type="button" className="button catalog-secondary" onClick={onHelp}>
          게임 방법
        </button>} />
    );
  }

  const park = mode.id === 'skytrail';
  return (
    <GameIntro mode={mode} face={park ? '>o<' : undefined} title={mode.group ? modesInGroup(mode.group)[0].name : mode.name}
      catView={village && <CatTurntable key={village.id} image={village.image} turn={village.turn} name={village.breed} />} background={park ? 'woods' : mode.direct ? undefined : backgroundId} onBack={onBack} backLabel={backLabel} busy={busy}
      panel={park ? '고양이 집사들의 블록 마을' : undefined}
      setup={<form className="intro-setup lobby-form" onSubmit={(event) => {
        event.preventDefault();
        onStart('login');
      }}>
        {mode.group && <ModePicker mode={mode} onChange={onModeChange} disabled={busy} />}
        {park && <fieldset className="mode-picker park-cat-picker" disabled={busy}>
          <legend>고양이 선택</legend>
          {parkCats.map(({ id, breed, image }) => (
            <label key={id} className="mode-option">
              <input type="radio" name="park-cat" value={id} checked={id === parkCat} onChange={() => onParkCatChange(id)} />
              <span className="mode-option-art"><img src={image} alt="" draggable="false" /></span>
              <span>{breed}</span>
            </label>
          ))}
        </fieldset>}
        {(!mode.direct || park) && <>
          <div className="catalog-field">
            <label htmlFor="player-nickname">닉네임</label>
            <input id="player-nickname" name="nickname" value={nickname}
              onChange={(event) => onNicknameChange(event.target.value)} autoComplete="nickname"
              placeholder="닉네임" minLength={2} maxLength={20}
              aria-describedby={error ? 'start-error' : undefined} required disabled={busy} />
            {park && nickname.trim() && <span className="village-name">→ {villageName(nickname.trim())}</span>}
          </div>
          {park ? <div className="catalog-field">
            <label htmlFor="park-pin">확인번호 네 자리</label>
            <input id="park-pin" name="pin" type="password" inputMode="numeric" autoComplete="off" placeholder="확인번호 네 자리"
              value={parkPin} onChange={(event) => onParkPinChange(event.target.value.replace(/[^0-9]/g, ''))}
              pattern="[0-9]{4}" minLength={4} maxLength={4} required disabled={busy} />
          </div> : <GamePreferences backgroundId={backgroundId} onBackgroundChange={onBackgroundChange} />}
        </>}
        {error && <p id="start-error" ref={showError} className="form-error" role="alert">{error}</p>}
        <div className={`intro-buttons${park ? ' park-buttons' : ''}`}>
          <button className="intro-start" disabled={busy}>{busy ? '준비 중…' : '게임 시작'}</button>
          {/* Enter는 게임 시작으로 가도록 제출 버튼으로 두지 않는다. */}
          {park && <button type="button" className="button park-register" disabled={busy}
            onClick={(event) => { if (event.currentTarget.form.reportValidity()) onStart('register'); }}>새 모찌 등록</button>}
        </div>
        {park && <p className="park-hint">처음 왔다면 닉네임과 확인번호를 정하고 ‘새 모찌 등록’을 눌러요.</p>}
      </form>}>
      {children}
    </GameIntro>
  );
}
