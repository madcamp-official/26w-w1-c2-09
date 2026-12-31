import { CircleHelp, PawPrint, Play } from 'lucide-react';
import { backgrounds } from './backgrounds.js';
import { mochiPortrait } from './Playfield.jsx';

export function StartScreen({
  nickname, onNicknameChange, backgroundId, onBackgroundChange, onStart, onHelp, busy, error, children,
}) {
  return (
    <section className="stack" aria-labelledby="start-title">
      <aside className="top-records" aria-label="모찌 랭킹과 내 기록">{children}</aside>
      <div className="arcade-board arcade-board--start">
        <div className="arcade-play">
          <h1 id="start-title">쓰담<em>쓰담</em></h1>
          <p className="arcade-description">모찌가 돌아보기 전에 손을 떼세요!</p>
          <div className="arcade-portrait" aria-hidden="true">
            <PawPrint className="arcade-paw arcade-paw--left" />
            <img src={mochiPortrait} alt="" draggable="false" />
            <PawPrint className="arcade-paw arcade-paw--right" />
          </div>
          <form className="lobby-form" onSubmit={(event) => { event.preventDefault(); onStart(); }}>
            <label htmlFor="player-nickname">닉네임</label>
            <input id="player-nickname" name="nickname" value={nickname}
              onChange={(event) => onNicknameChange(event.target.value)} autoComplete="nickname"
              placeholder="예: 모찌집사" minLength={2} maxLength={20}
              aria-describedby={error ? 'start-error' : undefined} required disabled={busy} />
            {error && <p id="start-error" className="form-error" role="alert">{error}</p>}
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
          <button className="text-button arcade-help" onClick={onHelp}><CircleHelp size={16} /> 게임 방법</button>
        </div>
      </div>
    </section>
  );
}
