import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { findArcadeGame } from '../minigames/index.js';
import { createRun } from '../minigames/runtime.js';
import { usePlayerCat } from './playerCat.js';
import './arcade.css';

const COUNTDOWN = 3;
const KEY_NAMES = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'action', Enter: 'action',
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [[`Digit${i + 1}`, `n${i + 1}`], [`Numpad${i + 1}`, `n${i + 1}`]]).flat()),
};

// 미니게임 런타임을 화면에 그린다. 다른 게임과 같은 약속(mode, character, background, paused, onFinish, children)을 따른다.
export function ArcadeGame({ mode, character, background, paused, onFinish, onScore, children }) {
  const game = findArcadeGame(mode.id) ?? findArcadeGame(`arcade-${mode.arcade}`);
  // 마을에서 고른 고양이가 있으면 미니게임에도 그 고양이가 나온다.
  const playerCat = usePlayerCat();
  const [run] = useState(() => createRun(game, { seed: mode.seed ?? Date.now(), mode }));
  const [, redraw] = useState(0);
  const [countdown, setCountdown] = useState(mode.countdown ?? COUNTDOWN);
  const scene = useRef(null);
  const finished = useRef(false);
  const pausedRef = useRef(paused);
  const reported = useRef(0);
  const [unit, setUnit] = useState(0);
  useLayoutEffect(() => { pausedRef.current = paused; }, [paused]);

  // 그림 크기는 판의 짧은 변에 맞춘다. 컨테이너 단위는 이 화면 구성에서 높이를 못 읽어 직접 잰다.
  useLayoutEffect(() => {
    const element = scene.current;
    const measure = () => setUnit(Math.min(element.clientWidth, element.clientHeight) / 100);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    scene.current?.focus({ preventScroll: true });
    let frame = 0;
    let last = performance.now();
    let waiting = countdown;
    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        if (waiting > 0) {
          waiting = Math.max(0, waiting - dt);
          setCountdown(Math.ceil(waiting));
        } else run.advance(dt);
      }
      redraw((n) => n + 1);
      if (run.score !== reported.current) {
        reported.current = run.score;
        onScore?.(run.score);
      }
      if (run.finished && !finished.current) {
        finished.current = true;
        onFinish({ score: run.score, stage: 1, reason: 'time' });
      }
      if (!run.finished) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
    // 한 판의 런타임은 처음 한 번만 만든다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const live = countdown === 0 && !paused && !run.finished;
  function keydown(event) {
    const key = KEY_NAMES[event.code];
    if (!key) return;
    event.preventDefault();
    if (live && !event.repeat) run.send({ type: 'key', key });
  }
  function keyup(event) {
    const key = KEY_NAMES[event.code];
    if (key && live) run.send({ type: 'release', key });
  }
  function release() {
    if (live) run.send({ type: 'release', key: 'tap' });
  }
  function pointer(event) {
    // 끌기를 받는 게임만 누른 채 움직이는 동안 계속 위치를 보낸다.
    if (event.type === 'pointermove' && !(game.drag && event.buttons)) return;
    if (!live) return;
    const box = scene.current.getBoundingClientRect();
    run.send({ type: 'tap', x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height });
  }

  const seconds = Number.isFinite(run.rules.seconds) ? Math.ceil(run.timeLeft) : null;
  const target = Number.isFinite(run.rules.targetScore) ? run.rules.targetScore : null;
  return (
    <section className="game-cabinet arcade-cabinet" aria-labelledby="arcade-title" style={{ '--arcade-color': game.color }}>
      <header className="game-toolbar">
        <h1 className="game-location" id="arcade-title"><span><Gamepad2 size={17} aria-hidden="true" /></span> {game.name}</h1>
        <dl className="game-stats" aria-label="게임 현황">
          {seconds !== null && <div className="game-stat"><dt>시간</dt><dd>{seconds}초</dd></div>}
          {target !== null && <div className="game-stat"><dt>목표</dt><dd>{target}점</dd></div>}
          <div className="game-stat game-stat--score"><dt>점수</dt><dd data-testid="arcade-score">{run.score.toLocaleString('ko-KR')}</dd></div>
        </dl>
      </header>
      <div className="scene arcade-scene" ref={scene} tabIndex={0} onKeyDown={keydown} onKeyUp={keyup} onPointerDown={pointer} onPointerMove={pointer} onPointerUp={release}
        aria-label={`${game.name} 경기장. ${game.detail}`} data-arcade={game.id} data-finished={run.finished || undefined}
        style={{ '--arcade-unit': `${unit}px` }}>
        <img src={background.image} className="scene-background" alt="" draggable="false" />
        <div className="scene-vignette" />
        <div className="arcade-stage" aria-hidden="true">
          {run.view().map((sprite, index) => <Sprite key={index} sprite={sprite} catImage={playerCat?.image ?? character.idle}
            catFacesLeft={Boolean(playerCat)} />)}
        </div>
        {countdown > 0 && !run.finished && <div className="arcade-countdown" role="status">{countdown}</div>}
        {!run.finished && countdown === 0 && run.elapsed < 3 && <div className="scene-action"><span className="game-hint">{game.detail}</span></div>}
        {children}
      </div>
    </section>
  );
}

// square가 참이면 (x, y)는 판 가운데에서 짧은 변 비율만큼 떨어진 자리이고 w·h도 짧은 변 비율이라, 화면 비율과 상관없이 정사각형 칸을 그린다.
// 마을 고양이 그림은 왼쪽을 보고 원래 고양이 그림은 오른쪽을 봐서, 마을 고양이는 한 번 더 뒤집어 같은 쪽을 보게 한다.
function Sprite({ sprite, catImage, catFacesLeft }) {
  const { kind, x, y, size = 0.05, w, h, text, color, tone, opacity = 1, angle = 0, radius = 0, outline, tint, flip, square } = sprite;
  const unit = (value) => `calc(var(--arcade-unit) * ${value * 100})`;
  const place = square
    ? { left: `calc(50% + ${unit(x)})`, top: `calc(50% + ${unit(y)})`, opacity, rotate: `${angle}deg` }
    : { left: `${x * 100}%`, top: `${y * 100}%`, opacity, rotate: `${angle}deg` };
  if (kind === 'box') {
    return <span className="arcade-box" style={{ ...place, width: square ? unit(w) : `${w * 100}%`, height: square ? unit(h) : `${h * 100}%`,
      background: color, borderRadius: `${radius * 100}%`, outline: outline ? `3px solid ${outline}` : undefined }} />;
  }
  if (kind === 'cat') {
    return <img className="arcade-cat" src={catImage} alt="" draggable="false"
      style={{ ...place, height: unit(size), scale: Boolean(flip) !== catFacesLeft ? '-1 1' : undefined }} />;
  }
  return (
    <span className={`arcade-${kind}${tone ? ` arcade-tone--${tone}` : ''}`}
      style={{ ...place, fontSize: `calc(var(--arcade-unit) * ${size * 100})`, color, '--arcade-tint': tint }}>{text}</span>
  );
}
