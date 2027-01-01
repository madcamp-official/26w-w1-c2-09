import { useEffect, useRef, useState } from 'react';
import { CircleAlert, Hand, Heart, MapPin, PawPrint, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { PetGame } from '../game/engine.js';
import { CatWalk, Stroll } from '../game/walk.js';
import { tigerAt } from '../game/solo.js';
import { findCharacter } from './characters.js';
import { RestingSprites, WalkingSprites } from './CatSprites.jsx';
import turnBody from '../assets/mochi-turn-body.webp';
import scratchBody from '../assets/mochi-scratch-body.webp';
import scratchPaw from '../assets/mochi-scratch-paw.webp';
import tiger1 from '../assets/tiger-walk-1.webp';
import tiger2 from '../assets/tiger-walk-2.webp';
import handBack from '../assets/hand-back.webp';

const tigerWalk = [tiger1, tiger2];
const TAIL_FRAMES = 24;
const TAIL_SWING_MS = 1_500;
const stoppedPoses = ['clear', 'retry', 'recover', 'caught'];
const poseFor = { idle: 'idle', petting: 'petting', warning: 'warning', fake: 'warning', clear: 'turn', retry: 'turn', recover: 'turn', caught: 'turn' };
const empty = { phase: 'idle', holding: false, missing: false, score: 0, nearMissBonus: 0, stage: 1, started: false, reachedMinimum: false };

// 모찌 버튼 안쪽 타원에 손이 있는지 확인한다.
function onCat(target, x, y) {
  const { left, top, width, height } = target.getBoundingClientRect();
  const dx = (x - (left + width / 2)) / (width * 0.42);
  const dy = (y - (top + height * 0.55)) / (height * 0.42);
  return dx * dx + dy * dy <= 1;
}

function ScratchMarks() {
  return (
    <svg className="scratch-marks" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {[[0, 12], [14, 4], [28, 2], [42, 8]].map(([x, y]) => (
        <path key={x} d={`M${80 + x} ${y} Q${70 + x} ${47 + y} ${38 + x} ${84 + y / 2} Q${65.5 + x} ${44.5 + y} ${80 + x} ${y}Z`} />
      ))}
    </svg>
  );
}

function Cat({ phase, holding, walkingSprite, character, scratching, restPose }) {
  const mochi = character.id === 'mochi';
  const pose = scratching ? 'scratch' : poseFor[phase];
  const poses = {
    idle: character.idle, petting: character.petting, warning: character.warning,
    turn: mochi ? turnBody : character.turn, ...(mochi ? { scratch: scratchBody } : {}),
  };
  return (
    <span className={`cat cat--${phase}`} aria-hidden="true">
      <span className="cat-shadow" />
      {Object.entries(poses).map(([name, asset]) => (
        <img key={name} src={asset} alt="" draggable="false"
          className={`cat-pose ${pose === name ? 'cat-pose--visible' : ''}`} />
      ))}
      {mochi && (pose === 'turn' || pose === 'scratch') && <span className="cat-pose cat-pose--visible">
        <span className="cat-tail cat-tail--turn" />
      </span>}
      {scratching && <img src={scratchPaw} alt="" draggable="false" className="cat-paw cat-paw--swipe" />}
      {restPose && <RestingSprites character={character} pose={restPose} />}
      <WalkingSprites character={character} spriteRef={walkingSprite} />
      {holding && phase === 'petting' && (
        <span className="pet-hearts"><Heart size={19} /><Heart size={14} /><Heart size={11} /></span>
      )}
    </span>
  );
}

function Scene({ state, background, character, mode, scratching, children }) {
  return (
    <section className="game-cabinet" aria-labelledby="game-location">
      <header className="game-toolbar">
        <h1 id="game-location" className="game-location">
          <span><MapPin size={16} aria-hidden="true" /></span> {character.name}의 {background.name}
        </h1>
        <dl className="game-stats" aria-label="게임 현황">
          {mode.seconds && <div className="game-stat"><dt>시간</dt><dd>{state.seconds ?? mode.seconds}초</dd></div>}
          {mode.combo && <div className="game-stat"><dt>콤보</dt><dd>{state.combo ?? 0}</dd></div>}
          {mode.targetStage && <div className="game-stat"><dt>경과</dt><dd>{state.elapsedSeconds ?? 0}초</dd></div>}
          {mode.id === 'hearts' && <div className="game-stat"><dt>목숨</dt><dd>{state.lives ?? 3}</dd></div>}
          <div className="game-stat"><dt>단계</dt><dd>{Math.min(state.stage, mode.targetStage ?? state.stage)}{mode.targetStage ? ` / ${mode.targetStage}` : ''}</dd></div>
          <div className="game-stat game-stat--score">
            <dt>점수</dt><dd>{state.score.toLocaleString('ko-KR')}</dd>
          </div>
        </dl>
      </header>
      <div className={`scene scene--${state.phase} ${background.bright ? 'scene--bright' : ''} ${scratching ? 'scene--scratch' : ''}`}>
        <img src={background.image} alt="" className="scene-background" draggable="false" fetchPriority="high" />
        <div className="scene-vignette" />
        {children}
        {scratching && <ScratchMarks />}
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

function hintFor(state, name) {
  switch (state.phase) {
    case 'caught': return { Icon: CircleAlert, text: `${name}한테 들켰어요!` };
    case 'clear': return { Icon: Sparkles, text: `${state.stage}단계! 다음 쓰다듬기를 시작해요.` };
    case 'recover': return { Icon: Heart, text: '들켰어요! 같은 단계에서 계속해요.' };
    case 'retry': return { Icon: RotateCcw, text: '1초를 채우지 못했어요. 같은 단계 다시!' };
    case 'warning':
    case 'fake': return { Icon: Zap, text: `앗, ${name}가 눈치챘을지도!` };
    default:
      if (state.missing) return { Icon: Hand, text: '고양이를 놓쳤어요! 따라가며 쓰다듬으세요.' };
      if (state.tiger) return { Icon: CircleAlert, text: '호랑이다! 닿지 않게 손을 피하세요.' };
      if (!state.started) return { Icon: Hand, text: `움직이는 ${name}를 길게 눌러 쓰다듬으세요.` };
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

export function LiveGame({ background, character = findCharacter('mochi'), mode, onFinish, children }) {
  const [engine] = useState(() => new PetGame(Math.random, mode));
  const [startedAt] = useState(() => performance.now());
  const [walk] = useState(() => new CatWalk());
  const [stroll] = useState(() => mode.id === 'classic' ? new Stroll(startedAt) : null);
  const [state, setState] = useState(empty);
  const current = useRef(empty);
  const finishRef = useRef(onFinish);
  // 누르고 있는 포인터. touching은 손이 모찌 위에 있어 실제로 쓰다듬는 중인지 나타낸다.
  const pointer = useRef(null);
  const target = useRef(null);
  const walkingSprite = useRef(null);
  const tigerTarget = useRef(null);
  const hitTiger = useRef(false);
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
    let lastFrame = performance.now();
    let tailSwing = 0;

    function render(now) {
      const elapsed = now - startedAt;
      const frameTime = now - lastFrame;
      const timeLeft = mode.seconds ? Math.max(0, mode.seconds * 1_000 - elapsed) : null;
      const tiger = mode.id === 'tiger' ? tigerAt(elapsed) : null;
      const cat = target.current;
      if (cat) {
        const lookingBack = engine.transition && now < engine.transition.until;
        const { phase } = current.current;
        stroll?.advance(now, frameTime, phase === 'warning' || phase === 'fake');
        const pace = stroll?.pace ?? 1;
        walk.advance(engine.stage, Math.min(frameTime, 100) * pace, cat.parentElement.clientWidth, cat.offsetWidth,
          !engine.result && !lookingBack && pace > 0);
        cat.style.setProperty('--cat-x', `${walk.offset}px`);
      }
      lastFrame = now;
      track(now);
      const held = pointer.current;
      if (tiger && held && tigerTarget.current && onCat(tigerTarget.current, held.x, held.y)) hitTiger.current = true;
      const endTime = mode.seconds ? startedAt + mode.seconds * 1_000 : Infinity;
      const snapshot = engine.snapshot(Math.min(now, endTime));
      const cleared = mode.targetStage && snapshot.stage > mode.targetStage;
      const reason = hitTiger.current ? 'tiger' : timeLeft === 0 ? 'time' : cleared ? 'clear' : snapshot.result ? 'caught' : null;
      const latest = {
        ...snapshot,
        phase: reason ? 'caught' : snapshot.phase,
        holding: !reason && snapshot.holding,
        lives: engine.lives, combo: engine.combo, elapsedSeconds: mode.targetStage ? Math.floor(elapsed / 1_000) : null,
        seconds: timeLeft === null ? null : Math.ceil(timeLeft / 1_000),
        missing: Boolean(held && !held.touching),
        tiger,
        restPose: stroll?.pose,
        result: reason ? { score: snapshot.score, stage: Math.min(snapshot.stage, mode.targetStage ?? snapshot.stage), elapsed, reason } : null,
      };
      if (cat) {
        const walking = walk.frame !== null && !stoppedPoses.includes(latest.phase);
        cat.classList.toggle('cat-target--walking', walking);
        if (stroll) {
          const annoyed = latest.phase === 'warning' || latest.phase === 'fake';
          const calm = latest.phase === 'idle' || latest.phase === 'petting';
          cat.classList.toggle('cat-target--resting', !walking && calm);
          cat.style.setProperty('--rest-angle', `${walk.angle}deg`);
          // 왼쪽을 보고 쉬던 고양이는 신호가 떠도 같은 쪽을 본다.
          cat.style.setProperty('--facing', !walking && annoyed ? walk.direction : 1);
        }
        if (walking && walkingSprite.current) {
          walkingSprite.current.dataset.step = walk.frame;
          walkingSprite.current.style.setProperty('--walk-angle', `${walk.angle}deg`);
          const annoyed = latest.phase === 'warning' || latest.phase === 'fake';
          tailSwing = (tailSwing + frameTime / TAIL_SWING_MS * (annoyed ? 3 : 1)) % 1;
          walkingSprite.current.style.setProperty('--tail-frame', Math.floor(tailSwing * TAIL_FRAMES));
        }
      }
      const previous = current.current;
      if (Object.keys(latest).some((key) => latest[key] !== previous[key])) {
        current.current = latest;
        setState(latest);
      }
      if (latest.result) {
        finishRef.current(latest.result);
      } else frame = requestAnimationFrame(render);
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
  }, [engine, walk, mode, startedAt]);

  function end(id) {
    if (pointer.current?.id !== id) return;
    if (pointer.current.touching) engine.release(performance.now());
    pointer.current = null;
  }

  const { Icon, text } = hintFor(state, character.name);
  const scratching = character.id === 'mochi' && state.result?.reason === 'caught';
  return (
    <Scene state={state} background={background} character={character} mode={mode} scratching={scratching}>
      <button
        type="button"
        className="cat-target"
        ref={target}
        tabIndex={-1}
        aria-label={`${character.name} 쓰다듬기. 움직이는 고양이를 누른 채 따라가다가 돌아보기 전에 손을 떼세요.`}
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
        <Cat phase={state.phase} holding={state.holding} walkingSprite={walkingSprite} character={character} scratching={scratching} restPose={state.restPose} />
        <span className="stroke-hand" aria-hidden="true"><img src={handBack} alt="" draggable="false" /></span>
        {(state.phase === 'warning' || state.phase === 'fake') && <span className="cat-alert" aria-hidden="true">💢</span>}
      </button>
      {state.tiger && !state.result && (
        <button type="button" className="tiger-target" ref={tigerTarget} aria-label="호랑이. 만지면 탈락해요."
          onPointerDown={(event) => { if (event.button === 0 && onCat(event.currentTarget, event.clientX, event.clientY)) hitTiger.current = true; }}
          onClick={(event) => { if (event.detail === 0) hitTiger.current = true; }}
          style={{ left: `${state.tiger.x}%`, '--direction': state.tiger.direction }}>
          <img src={tigerWalk[state.tiger.frame]} alt="" draggable="false" />
          <span>호랑이 · 손 떼기</span>
        </button>
      )}
      <div className="scene-action">
        <span className="game-hint" aria-live="polite">
          <Icon size={17} />{text}
        </span>
      </div>
      {children}
    </Scene>
  );
}
