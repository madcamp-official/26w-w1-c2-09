import { useEffect, useRef, useState } from 'react';
import { CircleAlert, Hand, Heart, MapPin, PawPrint, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { PetGame } from '../game/engine.js';
import idle from '../assets/mochi-idle.webp';
import petting from '../assets/mochi-petting.webp';
import warning from '../assets/mochi-warning.webp';
import turn from '../assets/mochi-turn.webp';
import handBack from '../assets/hand-back.webp';

export const mochiPortrait = turn;
const poses = { idle, petting, warning, fake: warning, clear: turn, retry: turn, caught: turn };
const empty = { phase: 'idle', holding: false, missing: false, score: 0, nearMissBonus: 0, stage: 1, started: false, reachedMinimum: false };

// 모찌는 단계가 오를수록 더 넓고 빠르게 좌우로 움직인다. 반환값은 배경 너비 대비 %.
const catSpeed = (stage) => Math.min(2.6, 0.7 + stage * 0.16);

function catOffset(stage, t, room, cat) {
  const reach = Math.max(0, (room - cat) / 2 - 2) / room * 100;
  const range = reach * Math.min(1, 0.35 + stage * 0.1);
  return range * (0.68 * Math.sin(t) + 0.32 * Math.sin(2.13 * t + 1.3));
}

// 모찌 버튼 안쪽 타원에 손이 있는지 확인한다.
function onCat(target, x, y) {
  const { left, top, width, height } = target.getBoundingClientRect();
  const dx = (x - (left + width / 2)) / (width * 0.42);
  const dy = (y - (top + height * 0.55)) / (height * 0.42);
  return dx * dx + dy * dy <= 1;
}

function Cat({ phase, holding }) {
  return (
    <span className={`cat cat--${phase}`} aria-hidden="true">
      <span className="cat-shadow" />
      {Object.entries({ idle, petting, warning, turn }).map(([name, asset]) => (
        <img key={name} src={asset} alt="" draggable="false"
          className={`cat-pose ${poses[phase] === asset ? 'cat-pose--visible' : ''}`} />
      ))}
      {holding && phase === 'petting' && (
        <span className="pet-hearts"><Heart size={19} /><Heart size={14} /><Heart size={11} /></span>
      )}
    </span>
  );
}

function Scene({ state, background, children }) {
  return (
    <section className="game-cabinet" aria-labelledby="game-location">
      <header className="game-toolbar">
        <h1 id="game-location" className="game-location">
          <span><MapPin size={16} aria-hidden="true" /></span> 모찌의 {background.name}
        </h1>
        <dl className="game-stats" aria-label="게임 현황">
          <div className="game-stat"><dt>단계</dt><dd>{state.stage}</dd></div>
          <div className="game-stat game-stat--score">
            <dt>점수</dt><dd>{state.score.toLocaleString('ko-KR')}</dd>
          </div>
        </dl>
      </header>
      <div className={`scene scene--${state.phase} ${background.bright ? 'scene--bright' : ''}`}>
        <img src={background.image} alt="" className="scene-background" draggable="false" fetchPriority="high" />
        <div className="scene-vignette" />
        {children}
        {state.nearMissBonus > 0 && (
          <div className="bonus-pop" role="status">
            <span className="bonus-label"><Sparkles size={14} aria-hidden="true" /> 보너스!</span>
            <strong>+{state.nearMissBonus}<span>점</span></strong>
          </div>
        )}
      </div>
    </section>
  );
}

function hintFor(state) {
  switch (state.phase) {
    case 'caught': return { Icon: CircleAlert, text: '모찌한테 들켰어요!' };
    case 'clear': return { Icon: Sparkles, text: `${state.stage}단계! 다음 쓰다듬기를 시작해요.` };
    case 'retry': return { Icon: RotateCcw, text: '1초를 채우지 못했어요. 같은 단계 다시!' };
    case 'warning':
    case 'fake': return { Icon: Zap, text: '앗, 모찌가 눈치챘을지도!' };
    default:
      if (state.missing) return { Icon: Hand, text: '모찌를 놓쳤어요! 따라가며 쓰다듬으세요.' };
      if (!state.started) return { Icon: Hand, text: '움직이는 모찌를 길게 눌러 쓰다듬으세요.' };
      return state.reachedMinimum
        ? { Icon: PawPrint, text: '1초 달성! 돌아보기 전에 손을 떼세요.' }
        : { Icon: Hand, text: '누적 1초를 채워 다음 단계에 도전하세요.' };
  }
}

function positionHand(target, x, y) {
  const bounds = target.getBoundingClientRect();
  const relativePosition = (value, start, size) => Math.max(0, Math.min(100, (value - start) / size * 100));
  target.style.setProperty('--hand-x', `${relativePosition(x, bounds.left, bounds.width)}%`);
  target.style.setProperty('--hand-y', `${relativePosition(y, bounds.top, bounds.height)}%`);
}

export function LiveGame({ background, onFinish, children }) {
  const [engine] = useState(() => new PetGame());
  const [state, setState] = useState(empty);
  const current = useRef(empty);
  const finishRef = useRef(onFinish);
  // 누르고 있는 포인터. touching은 손이 모찌 위에 있어 실제로 쓰다듬는 중인지 나타낸다.
  const pointer = useRef(null);
  const target = useRef(null);
  finishRef.current = onFinish;

  // 모찌가 움직이거나 손이 움직일 때마다 손이 모찌 위에 있는지 다시 판정한다.
  function track(now) {
    const held = pointer.current;
    const cat = target.current;
    if (!held || !cat) return;
    const inside = onCat(cat, held.x, held.y);
    if (inside && !held.touching) held.touching = engine.press(now);
    else if (!inside && held.touching) {
      engine.release(now);
      held.touching = false;
    }
    if (held.touching) positionHand(cat, held.x, held.y);
  }

  useEffect(() => {
    let frame;
    let wander = 0;
    let lastFrame = performance.now();

    function render(now) {
      const cat = target.current;
      if (cat && !engine.result) {
        wander += Math.min(now - lastFrame, 100) / 1_000 * catSpeed(engine.stage);
        cat.style.setProperty('--cat-x', `${catOffset(engine.stage, wander, cat.parentElement.clientWidth, cat.offsetWidth)}%`);
      }
      lastFrame = now;
      track(now);
      const latest = { ...engine.snapshot(now), missing: Boolean(pointer.current && !pointer.current.touching) };
      const previous = current.current;
      if (Object.keys(latest).some((key) => latest[key] !== previous[key])) {
        current.current = latest;
        setState(latest);
      }
      if (latest.result) finishRef.current(latest.result);
      else frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
    function releaseInput() {
      if (pointer.current?.touching) engine.release(performance.now());
      pointer.current = null;
    }
    document.addEventListener('visibilitychange', releaseInput);
    window.addEventListener('blur', releaseInput);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', releaseInput);
      window.removeEventListener('blur', releaseInput);
    };
  }, [engine]);

  function end(id) {
    if (pointer.current?.id !== id) return;
    if (pointer.current.touching) engine.release(performance.now());
    pointer.current = null;
  }

  const { Icon, text } = hintFor(state);
  return (
    <Scene state={state} background={background}>
      <button
        type="button"
        className="cat-target"
        ref={target}
        tabIndex={-1}
        aria-label="모찌 쓰다듬기. 움직이는 모찌를 누른 채 따라가다가 돌아보기 전에 손을 떼세요."
        aria-pressed={state.holding}
        disabled={Boolean(state.result)}
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          if (event.button !== 0 || pointer.current !== null) return;
          event.preventDefault();
          pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, touching: false };
          event.currentTarget.setPointerCapture(event.pointerId);
          track(performance.now());
        }}
        onPointerMove={(event) => {
          if (pointer.current?.id !== event.pointerId) return;
          pointer.current.x = event.clientX;
          pointer.current.y = event.clientY;
          track(performance.now());
        }}
        onPointerUp={(event) => end(event.pointerId)}
        onPointerCancel={(event) => end(event.pointerId)}
        onLostPointerCapture={(event) => end(event.pointerId)}
      >
        <Cat phase={state.phase} holding={state.holding} />
        <span className="stroke-hand" aria-hidden="true"><img src={handBack} alt="" draggable="false" /></span>
        {(state.phase === 'warning' || state.phase === 'fake') && <span className="cat-alert" aria-hidden="true">💢</span>}
      </button>
      <div className="scene-action">
        <span className="game-hint" aria-live="polite">
          <Icon size={17} />{text}
        </span>
      </div>
      {children}
    </Scene>
  );
}
