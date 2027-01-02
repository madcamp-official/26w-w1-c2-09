import { useEffect, useRef } from 'react';
import { MODE_SUMMARY } from '../game/guide.js';
import { findBackground } from './backgrounds.js';
import { findCharacter } from './characters.js';
import { rulesForDevice } from './device.js';
import { modeCapacity } from './GameCatalog.jsx';
import './intro.css';

// 게임을 고르면 열리는 시작 화면. 고른 배경 위에 그 모드의 고양이와 짧은 규칙을 보여주고 setup에서 시작한다.
export function GameIntro({ mode, title = mode.name, face, catImage, catView, background, onBack, backLabel = '← 게임 목록', busy = false, setup, children }) {
  const heading = useRef(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current.focus({ preventScroll: true });
  }, [title]);

  return (
    <section className="game-intro" aria-labelledby="intro-title">
      <img className="intro-backdrop" src={findBackground(background).image} alt="" draggable="false" />
      <div className="intro-title">
        {onBack && <button type="button" className="intro-link" onClick={onBack} disabled={busy}>{backLabel}</button>}
        <h1 id="intro-title" ref={heading} tabIndex={-1}>{title}{face && <> <span className="intro-face" aria-hidden="true">{face}</span></>}</h1>
        {mode?.max && <p className="intro-capacity">{modeCapacity(mode)}</p>}
        {mode && <ul>{rulesForDevice(MODE_SUMMARY[mode.id] ?? [mode.detail]).map((rule) => <li key={rule}>{rule}</li>)}</ul>}
      </div>
      {catView ?? <img className="intro-cat" src={catImage ?? findCharacter(mode?.cat).turn} alt="" draggable="false" />}
      {setup}
      {children && <div className="intro-records">{children}</div>}
    </section>
  );
}
