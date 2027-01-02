import { PawPrint } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { MODE_SUMMARY } from '../game/guide.js';
import { findBackground } from './backgrounds.js';
import { findCharacter } from './characters.js';
import { rulesForDevice } from './device.js';
import { modeCapacity } from './GameCatalog.jsx';
import './intro.css';

// 게임을 고르면 열리는 시작 화면. 고른 배경 위에 그 모드의 고양이와 짧은 규칙을 보여주고 setup에서 시작한다.
// panel을 주면 제목과 setup을 카드 하나로 묶고 그 위에 작은 머리말을 단다(쓰담쓰담 마을 첫 화면).
export function GameIntro({ mode, title = mode.name, face, catImage, catView, background, onBack, backLabel = '← 게임 목록', busy = false, setup, panel, children }) {
  const heading = useRef(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current.focus({ preventScroll: true });
  }, [title]);

  const titleBlock = (
    <div className="intro-title">
      {onBack && <button type="button" className="intro-link" onClick={onBack} disabled={busy}>{backLabel}</button>}
      {panel && <p className="intro-eyebrow"><PawPrint size={15} strokeWidth={2.6} aria-hidden="true" />{panel}</p>}
      <h1 id="intro-title" ref={heading} tabIndex={-1}>{title}{face && <> <span className="intro-face" aria-hidden="true">{face}</span></>}</h1>
      {mode?.max && <p className="intro-capacity">{modeCapacity(mode)}</p>}
      {mode && <ul>{rulesForDevice(MODE_SUMMARY[mode.id] ?? [mode.detail]).map((rule) => <li key={rule}>{rule}</li>)}</ul>}
    </div>
  );

  return (
    <section className={panel ? 'game-intro game-intro--panel' : 'game-intro'} aria-labelledby="intro-title">
      <img className="intro-backdrop" src={findBackground(background).image} alt="" draggable="false" />
      {catView ?? <img className="intro-cat" src={catImage ?? findCharacter(mode?.cat).turn} alt="" draggable="false" />}
      {panel ? <div className="intro-panel">{titleBlock}{setup}</div> : <>{titleBlock}{setup}</>}
      {children && <div className="intro-records">{children}</div>}
    </section>
  );
}
