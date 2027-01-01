import { useEffect, useRef, useState } from 'react';
import { CircleAlert, Hand, Heart, MapPin, PawPrint, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { PetGame } from '../game/engine.js';
import { CatWalk } from '../game/walk.js';
import { TREAT_POINTS, treatAt, tigerAt } from '../game/solo.js';
import { findCharacter } from './characters.js';
import tiger1 from '../assets/tiger-walk-1.webp';
import tiger2 from '../assets/tiger-walk-2.webp';
import handBack from '../assets/hand-back.webp';
import churuPacket from '../assets/churu-packet.webp';

const tigerWalk = [tiger1, tiger2];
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

function Cat({ phase, holding, walkingSprite, character }) {
  const poses = { idle: character.idle, petting: character.petting, warning: character.warning, turn: character.turn };
  return (
    <span className={`cat cat--${phase}`} aria-hidden="true">
      <span className="cat-shadow" />
      {Object.entries(poses).map(([name, asset]) => (
        <img key={name} src={asset} alt="" draggable="false"
          className={`cat-pose ${poseFor[phase] === name ? 'cat-pose--visible' : ''}`} />
      ))}
      <span className="cat-walk" ref={walkingSprite}>
        {character.walk.map((asset, frame) => (
          <img key={frame} src={asset} alt="" draggable="false" data-frame={frame} />
        ))}
      </span>
      {holding && phase === 'petting' && (
        <span className="pet-hearts"><Heart size={19} /><Heart size={14} /><Heart size={11} /></span>
      )}
    </span>
  );
}

function Scene({ state, background, character, mode, children }) {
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
          {mode.id === 'treat' && <div className="game-stat"><dt>츄르</dt><dd>{state.treats ?? 0}개</dd></div>}
          <div className="game-stat"><dt>단계</dt><dd>{Math.min(state.stage, mode.targetStage ?? state.stage)}{mode.targetStage ? ` / ${mode.targetStage}` : ''}</dd></div>
          <div className="game-stat game-stat--score">
            <dt>점수</dt><dd>{state.score.toLocaleString('ko-KR')}</dd>
          </div>
        </dl>
      </header>
      <div className={`scene scene--${state.phase} ${background.bright ? 'scene--bright' : ''}`}>
        <img src={background.image} alt="" className="scene-background" draggable="false" fetchPriority="high" />
        <div className="scene-vignette" />
        {children}
        {(state.treatBonus || state.nearMissBonus) > 0 && (
          <div className="bonus-pop" role="status">
            <span className="bonus-label"><Sparkles size={14} aria-hidden="true" /> {state.treatBonus ? '츄르 보너스!' : '보너스!'}</span>
            <strong>+{state.treatBonus || state.nearMissBonus}<span>점</span></strong>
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
      if (state.treat) return { Icon: Sparkles, text: '떨어지는 츄르를 바닥에 닿기 전에 눌러요!' };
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
  const [state, setState] = useState(empty);
  const current = useRef(empty);
  const finishRef = useRef(onFinish);
  // 누르고 있는 포인터. touching은 손이 모찌 위에 있어 실제로 쓰다듬는 중인지 나타낸다.
  const pointer = useRef(null);
  const target = useRef(null);
  const walkingSprite = useRef(null);
  const tigerTarget = useRef(null);
  const extra = useRef({ treatId: -1, treats: 0, treatUntil: 0, hitTiger: false, ended: false });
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

    function render(now) {
      const elapsed = now - startedAt;
      const timeLeft = mode.seconds ? Math.max(0, mode.seconds * 1_000 - elapsed) : null;
      const treat = mode.id === 'treat' ? treatAt(elapsed) : null;
      const tiger = mode.id === 'tiger' ? tigerAt(elapsed) : null;
      const cat = target.current;
      if (cat) {
        const lookingBack = engine.transition && now < engine.transition.until;
        walk.advance(engine.stage, now - lastFrame, cat.parentElement.clientWidth, cat.offsetWidth,
          !engine.result && !lookingBack);
        cat.style.setProperty('--cat-x', `${walk.offset}px`);
      }
      lastFrame = now;
      track(now);
      const held = pointer.current;
      const side = extra.current;
      if (tiger && held && tigerTarget.current && onCat(tigerTarget.current, held.x, held.y)) side.hitTiger = true;
      const endTime = mode.seconds ? startedAt + mode.seconds * 1_000 : Infinity;
      const snapshot = engine.snapshot(Math.min(now, endTime));
      const score = snapshot.score + side.treats * TREAT_POINTS;
      const cleared = mode.targetStage && snapshot.stage > mode.targetStage;
      const reason = side.hitTiger ? 'tiger' : timeLeft === 0 ? 'time' : cleared ? 'clear' : snapshot.result ? 'caught' : null;
      const latest = {
        ...snapshot,
        phase: reason ? 'caught' : snapshot.phase,
        holding: !reason && snapshot.holding,
        score, lives: engine.lives, combo: engine.combo, elapsedSeconds: mode.targetStage ? Math.floor(elapsed / 1_000) : null,
        seconds: timeLeft === null ? null : Math.ceil(timeLeft / 1_000),
        missing: Boolean(held && !held.touching),
        treat: treat && treat.id > side.treatId ? treat : null,
        treats: side.treats, treatBonus: now < side.treatUntil ? TREAT_POINTS : 0,
        tiger,
        result: reason ? { score, stage: Math.min(snapshot.stage, mode.targetStage ?? snapshot.stage), treats: side.treats, elapsed, reason } : null,
      };
      if (cat) {
        const walking = walk.frame !== null && !stoppedPoses.includes(latest.phase);
        cat.classList.toggle('cat-target--walking', walking);
        if (walking && walkingSprite.current) {
          walkingSprite.current.dataset.step = walk.frame;
          walkingSprite.current.style.setProperty('--walk-angle', `${walk.angle}deg`);
        }
      }
      const previous = current.current;
      if (Object.keys(latest).some((key) => latest[key] !== previous[key])) {
        current.current = latest;
        setState(latest);
      }
      if (latest.result) {
        side.ended = true;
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

  function collectTreat() {
    const now = performance.now();
    const treat = treatAt(now - startedAt);
    const side = extra.current;
    if (!side.ended && treat && treat.y >= -3 && treat.y <= 100 && treat.id > side.treatId) {
      side.treatId = treat.id;
      side.treats += 1;
      side.treatUntil = now + 900;
    }
  }

  const { Icon, text } = hintFor(state, character.name);
  return (
    <Scene state={state} background={background} character={character} mode={mode}>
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
        <Cat phase={state.phase} holding={state.holding} walkingSprite={walkingSprite} character={character} />
        <span className="stroke-hand" aria-hidden="true"><img src={handBack} alt="" draggable="false" /></span>
        {(state.phase === 'warning' || state.phase === 'fake') && <span className="cat-alert" aria-hidden="true">💢</span>}
      </button>
      {state.treat && !state.result && (
        <button type="button" className="treat-target" aria-label="츄르 줍기" onClick={collectTreat}
          disabled={state.treat.y < -3 || state.treat.y > 100}
          style={{ left: `${state.treat.x}%`, top: `${state.treat.y}%` }}>
          <img src={churuPacket} alt="" draggable="false" />
          <b>+{TREAT_POINTS}</b>
        </button>
      )}
      {state.tiger && !state.result && (
        <button type="button" className="tiger-target" ref={tigerTarget} aria-label="호랑이. 만지면 탈락해요."
          onPointerDown={(event) => { if (event.button === 0 && onCat(event.currentTarget, event.clientX, event.clientY)) extra.current.hitTiger = true; }}
          onClick={(event) => { if (event.detail === 0) extra.current.hitTiger = true; }}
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
