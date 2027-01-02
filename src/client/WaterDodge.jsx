import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useGameClock } from './useGameClock.js';
import { Droplets, PawPrint } from 'lucide-react';
import { DROP_SIZE, WATER_START_MS, WATER_WARN_MS, WATER_ZIGZAG_STAGE, WaterGame } from '../game/water.js';
import dropAsset from '../assets/water-drop.webp';
import { catPoint } from './catControls.js';
import { WalkingSprites } from './CatSprites.jsx';
import './water.css';

const directionKeys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
// 조이스틱을 이보다 적게 밀면 손 떨림으로 보고 움직이지 않는다.
const STICK_DEAD_ZONE = 0.16;
const STANDING_FRAME = 1;
// 물에 맞은 모습을 잠깐 보여준 뒤 결과를 연다.
const SPLASH_MS = 900;

function drawDrops(context, image, game) {
  const { width, height, drops } = game;
  const ratio = context.canvas.width / width;
  const size = Math.min(width, height) * DROP_SIZE;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  for (const { age, headX, headY, angle } of drops) {
    if (age < 0) {
      // 곧 들어올 자리에서 물결이 커진다.
      const progress = 1 + age / WATER_WARN_MS;
      context.lineWidth = 3;
      for (const ring of [0.55, 1]) {
        context.beginPath();
        context.arc(headX, headY, size * ring * (0.4 + progress), 0, 2 * Math.PI);
        context.strokeStyle = `rgb(255 255 255 / ${0.9 * progress})`;
        context.fillStyle = `rgb(47 155 240 / ${0.35 * progress})`;
        context.fill();
        context.stroke();
      }
    } else {
      context.save();
      context.translate(headX, headY);
      context.rotate(angle - Math.PI / 2);
      // 그림에서 둥근 부분의 가운데가 판정 위치에 오도록 맞춘다.
      context.drawImage(image, -size / 2, -size * 0.65, size, size);
      context.restore();
    }
  }
}

export function WaterDodge({ character, background, mode, onFinish, onScore, children, paused = false }) {
  const clock = useGameClock(paused);
  const [game] = useState(() => new WaterGame(mode));
  const [status, setStatus] = useState({
    score: 0, stage: 1, seconds: mode.seconds, frame: null, angle: 0, hit: false, soaked: false, over: false,
  });
  const scene = useRef(null);
  const canvas = useRef(null);
  const sprite = useRef(null);
  const keys = useRef(new Set());
  const pad = useRef({ x: 0, y: 0 });
  const destination = useRef(null);
  // 누른 채 끌고 있는 포인터. 고양이가 계속 따라온다.
  const dragging = useRef(null);
  // 조이스틱을 잡은 손가락과 가운데 위치
  const stick = useRef(null);
  const padElement = useRef(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;
  const report = useRef(onScore);
  report.current = onScore;

  useLayoutEffect(() => {
    if (!paused) {
      scene.current.focus({ preventScroll: true });
      return;
    }
    keys.current.clear();
    destination.current = null;
    dragging.current = null;
    if (stick.current) releaseStick({ pointerId: stick.current.id, currentTarget: padElement.current });
  }, [paused]);

  useLayoutEffect(() => {
    const board = scene.current;
    const context = canvas.current.getContext('2d');
    const image = new Image();
    image.src = dropAsset;
    let active = true;
    let animationFrame;
    let finishTimer;
    let last = clock.now();
    let reported = 0;
    image.decode().catch(() => {}).then(() => { if (active) game.start(); });

    function draw() {
      if (clock.pausedAt !== null) {
        animationFrame = requestAnimationFrame(draw);
        return;
      }
      const now = clock.now();
      const { clientWidth: width, clientHeight: height } = board;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.current.width !== Math.round(width * ratio) || canvas.current.height !== Math.round(height * ratio)) {
        canvas.current.width = Math.round(width * ratio);
        canvas.current.height = Math.round(height * ratio);
      }
      game.resize(width, height);
      const input = { ...pad.current };
      for (const key of keys.current) {
        input.x += directionKeys[key][0];
        input.y += directionKeys[key][1];
      }
      if (destination.current && Math.hypot(input.x, input.y) === 0) {
        const dx = destination.current.x * width - game.cat.x;
        const dy = destination.current.y * height - game.cat.y;
        const scale = Math.max(15, Math.hypot(dx, dy));
        input.x = dx / scale;
        input.y = dy / scale;
        if (Math.hypot(dx, dy) < 2) destination.current = null;
      }
      game.advance(now - last, input, sprite.current.offsetWidth);
      last = now;

      const { cat } = game;
      sprite.current.style.translate = `calc(${cat.x}px - 50%) calc(${cat.y}px - 50%)`;
      drawDrops(context, image, game);
      const latest = {
        score: game.score, stage: game.stage, seconds: game.secondsLeft, frame: cat.frame, angle: cat.angle,
        hit: game.shaking || game.result?.reason === 'water', soaked: game.soak > 0, over: Boolean(game.result),
      };
      setStatus((previous) => Object.keys(latest).every((key) => previous[key] === latest[key]) ? previous : latest);
      if (game.score !== reported) report.current?.(reported = game.score);
      if (game.result?.reason === 'water') finishTimer = setTimeout(() => finish.current(game.result), SPLASH_MS);
      else if (game.result) finish.current(game.result);
      else animationFrame = requestAnimationFrame(draw);
    }

    animationFrame = requestAnimationFrame(draw);
    return () => {
      active = false;
      cancelAnimationFrame(animationFrame);
      clearTimeout(finishTimer);
    };
  }, [game, clock]);

  useEffect(() => {
    const held = keys.current;
    function press(event) {
      if (!directionKeys[event.key] || game.result || clock.pausedAt !== null) return;
      event.preventDefault();
      destination.current = null;
      held.add(event.key);
    }
    const release = (event) => held.delete(event.key);
    const releaseAll = () => held.clear();
    window.addEventListener('keydown', press);
    window.addEventListener('keyup', release);
    window.addEventListener('blur', releaseAll);
    return () => {
      window.removeEventListener('keydown', press);
      window.removeEventListener('keyup', release);
      window.removeEventListener('blur', releaseAll);
    };
  }, [game, clock]);

  // 길게 눌러도 확대나 메뉴가 뜨지 않게 한다. React의 터치 이벤트는 passive라 직접 등록한다.
  useEffect(() => {
    const element = padElement.current;
    const keepTouch = (event) => { if (event.cancelable) event.preventDefault(); };
    element.addEventListener('touchstart', keepTouch, { passive: false });
    return () => element.removeEventListener('touchstart', keepTouch);
  }, []);

  // 누른 자리가 조이스틱의 가운데가 되어 화면을 보지 않고도 잡을 수 있다.
  function grabStick(event) {
    if (stick.current) return;
    destination.current = null;
    const area = event.currentTarget;
    const { left, top, width, height } = area.getBoundingClientRect();
    const radius = area.firstElementChild.offsetWidth / 2;
    const keepInside = (value, size) => Math.min(size - radius, Math.max(radius, value));
    const x = keepInside(event.clientX - left, width);
    const y = keepInside(event.clientY - top, height);
    stick.current = { id: event.pointerId, x: left + x, y: top + y, reach: radius * 0.62 };
    area.style.setProperty('--base-x', `${x - width / 2}px`);
    area.style.setProperty('--base-y', `${y - height / 2}px`);
    area.setPointerCapture(event.pointerId);
    area.dataset.held = '';
    moveStick(event);
  }

  function moveStick(event) {
    const held = stick.current;
    if (held?.id !== event.pointerId) return;
    const x = (event.clientX - held.x) / held.reach;
    const y = (event.clientY - held.y) / held.reach;
    const length = Math.hypot(x, y);
    const scale = 1 / Math.max(1, length);
    pad.current = length < STICK_DEAD_ZONE ? { x: 0, y: 0 } : { x: x * scale, y: y * scale };
    event.currentTarget.style.setProperty('--knob-x', `${x * scale * held.reach}px`);
    event.currentTarget.style.setProperty('--knob-y', `${y * scale * held.reach}px`);
  }

  function releaseStick(event) {
    if (stick.current?.id !== event.pointerId) return;
    stick.current = null;
    pad.current = { x: 0, y: 0 };
    for (const name of ['--base-x', '--base-y', '--knob-x', '--knob-y']) event.currentTarget.style.removeProperty(name);
    delete event.currentTarget.dataset.held;
  }

  function endDrag(event) {
    if (dragging.current === event.pointerId) dragging.current = null;
  }

  const { score, stage, seconds, frame, angle, hit, soaked, over } = status;
  return (
    <section className="game-cabinet water-cabinet" aria-labelledby="water-title">
      <header className="game-toolbar">
        <h1 className="game-location" id="water-title"><span><Droplets size={17} aria-hidden="true" /></span> 물 피하기</h1>
        <dl className="game-stats" aria-label="게임 현황">
          {mode.seconds && <div className="game-stat"><dt>시간</dt><dd>{seconds}초</dd></div>}
          <div className="game-stat"><dt>단계</dt><dd>{stage}</dd></div>
          <div className="game-stat game-stat--score"><dt>점수</dt><dd>{score.toLocaleString('ko-KR')}</dd></div>
        </dl>
      </header>
      <div className="scene churu-scene water-scene" ref={scene} tabIndex={0}
        aria-label="물 피하기 경기장. 바닥을 누르거나 누른 채 끌어서, 또는 방향키로 고양이를 움직이세요."
        onPointerDown={(event) => {
          if (event.button !== 0 || over || event.target.closest('button, [data-water-stick], [role="dialog"]')) return;
          scene.current.focus({ preventScroll: true });
          destination.current = catPoint(scene.current, event);
          dragging.current = event.pointerId;
          scene.current.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (dragging.current === event.pointerId && !over) destination.current = catPoint(scene.current, event);
        }}
        onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
        <img src={background.image} className="scene-background" alt="" draggable="false" />
        <div className="scene-vignette" />
        <span ref={sprite} className={`churu-cat water-cat ${frame !== null && !hit ? 'cat-target--walking' : ''} ${hit ? 'water-cat--hit' : soaked ? 'water-cat--soaked' : ''}`}
          aria-hidden="true" style={{ '--walk-angle': `${angle}deg` }}>
          <span className="cat-shadow" />
          <span className="cat-rest"><img className="water-cat-idle" src={character.idle} alt="" draggable="false" /></span>
          <WalkingSprites character={character} step={frame ?? STANDING_FRAME} />
          {hit && <>
            <img className="water-cat-face" src={character.turn} alt="" draggable="false" />
            <span className="water-splash">{Array.from({ length: 10 }, (_, index) => (
              <img key={index} src={dropAsset} alt="" draggable="false" style={{ '--turn': `${index * 36}deg` }} />
            ))}</span>
          </>}
        </span>
        <canvas ref={canvas} className="water-drops" aria-hidden="true" />
        {!over && stage > 1 && <span key={stage} className="water-stage" role="status">
          {stage === WATER_ZIGZAG_STAGE ? '이제 지그재그로 와요!' : `${stage}단계`}
        </span>}
        {soaked && !over && <div className="scene-action churu-action">
          <span className="game-hint" role="status"><Droplets size={16} aria-hidden="true" />젖어서 점수가 멈췄어요</span>
        </div>}
        {!over && !soaked && <div className="scene-action churu-action" style={{ '--hint-delay': `${WATER_START_MS + 2_500}ms` }}>
          <span className="game-hint water-hint"><PawPrint size={16} aria-hidden="true" />누르거나 끌어서 물방울을 피하세요!</span>
        </div>}
        {children}
      </div>
      <div className="water-pad" ref={padElement} data-water-stick="" aria-hidden="true"
        onPointerDown={grabStick} onPointerMove={moveStick}
        onPointerUp={releaseStick} onPointerCancel={releaseStick} onLostPointerCapture={releaseStick}>
        <span className="water-stick"><span className="water-knob" /></span>
      </div>
    </section>
  );
}
