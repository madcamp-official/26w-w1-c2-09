import { CircleHelp, PawPrint, Play, Users } from 'lucide-react';
import { SOLO_MODES } from '../game/modes.js';
import { backgrounds } from './backgrounds.js';
import { characters, findCharacter } from './characters.js';
import { MochiPortrait } from './CatSprites.jsx';

export function StartScreen({
  nickname, onNicknameChange, backgroundId, onBackgroundChange, characterId, onCharacterChange,
  mode, onModeChange, onStart, onParty, onHelp, busy, error, children,
}) {
  const character = findCharacter(characterId);
  return (
    <section className="stack" aria-labelledby="start-title">
      <aside className="top-records" aria-label="모찌 랭킹과 내 기록">{children}</aside>
      <div className="arcade-board arcade-board--start">
        <div className="arcade-play">
          <h1 id="start-title">쓰담<em>쓰담</em></h1>
          <p className="arcade-description">{character.name}가 돌아보기 전에 손을 떼세요!</p>
          <div className="arcade-portrait" aria-hidden="true">
            <PawPrint className="arcade-paw arcade-paw--left" />
            {character.id === 'mochi' ? <MochiPortrait /> : <img src={character.turn} alt="" draggable="false" />}
            <PawPrint className="arcade-paw arcade-paw--right" />
          </div>
          <form className="lobby-form" onSubmit={(event) => { event.preventDefault(); onStart(); }}>
            <label htmlFor="player-nickname">닉네임</label>
            <input id="player-nickname" name="nickname" value={nickname}
              onChange={(event) => onNicknameChange(event.target.value)} autoComplete="nickname"
              placeholder="예: 모찌집사" minLength={2} maxLength={20}
              aria-describedby={error ? 'start-error' : undefined} required disabled={busy} />
            {error && <p id="start-error" className="form-error" role="alert">{error}</p>}
            <fieldset className="character-picker" disabled={busy}>
              <legend>고양이</legend>
              {characters.map((item) => (
                <label className="character-option" key={item.id}>
                  <input type="radio" name="character" value={item.id} checked={item.id === characterId}
                    onChange={() => onCharacterChange(item.id)} />
                  <img src={item.turn} alt="" draggable="false" />
                  <span>{item.name}</span>
                </label>
              ))}
            </fieldset>
            <div className="solo-mode-picker">
              <label htmlFor="solo-mode">혼자 하기 모드</label>
              <select id="solo-mode" value={mode.id} onChange={(event) => onModeChange(event.target.value)} disabled={busy}>
                {SOLO_MODES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <p>{mode.detail}</p>
            </div>
            <fieldset className="background-picker" disabled={busy}>
              <legend>배경</legend>
              {backgrounds.map(({ id, name, image }) => (
                <label key={id} className="background-option">
                  <input type="radio" name="background" value={id} checked={id === backgroundId}
                    onChange={() => onBackgroundChange(id)} />
                  <img src={image} alt="" draggable="false" />
                  <span>{name}</span>
                </label>
              ))}
            </fieldset>
            <button className="button button-primary start-button" disabled={busy}>
              <Play size={20} fill="currentColor" /> {busy ? '준비 중…' : '게임 시작'}
            </button>
          </form>
          {onParty && <button type="button" className="button party-entry-button" onClick={onParty} disabled={busy}>
            <Users size={19} /> 친구와 함께하기
          </button>}
          <button className="text-button arcade-help" onClick={onHelp}><CircleHelp size={16} /> 게임 방법</button>
        </div>
      </div>
    </section>
  );
}
