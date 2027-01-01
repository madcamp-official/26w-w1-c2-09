import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Droplets, PawPrint } from 'lucide-react';
import { DROP_SIZE, WATER_START_MS, WATER_WARN_MS, WATER_ZIGZAG_STAGE, WaterGame, waterScore, waterStage } from '../game/water.js';
import dropAsset from '../assets/water-drop.webp';
import { WalkingSprites } from './CatSprites.jsx';
import './water.css';

const directionKeys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const padArrows = [['up', ArrowUp], ['left', ArrowLeft], ['right', ArrowRight], ['down', ArrowDown]];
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

export function WaterDodge({ character, background, onFinish, children }) {
  const [game] = useState(() => new WaterGame());
  const [status, setStatus] = useState({ score: 0, stage: 1, frame: null, angle: 0, hit: false });
  const scene = useRef(null);
  const canvas = useRef(null);
  const sprite = useRef(null);
  const keys = useRef(new Set());
  const pad = useRef({ x: 0, y: 0 });
  const padElement = useRef(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;

  useLayoutEffect(() => { scene.current.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    const board = scene.current;
    const context = canvas.current.getContext('2d');
    const image = new Image();
    image.src = dropAsset;
    let active = true;
    let animationFrame;
    let finishTimer;
    let last = performance.now();
    image.decode().catch(() => {}).then(() => { if (active) game.start(); });

    function draw(now) {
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
      input.x = Math.sign(input.x);
      input.y = Math.sign(input.y);
      game.advance(now - last, input, sprite.current.offsetWidth);
      last = now;

      const { cat } = game;
      sprite.current.style.translate = `calc(${cat.x}px - 50%) calc(${cat.y}px - 50%)`;
      drawDrops(context, image, game);
      const latest = {
        score: waterScore(game.elapsed), stage: waterStage(game.elapsed),
        frame: cat.frame, angle: cat.angle, hit: Boolean(game.result),
      };
      setStatus((previous) => Object.keys(latest).every((key) => previous[key] === latest[key]) ? previous : latest);
      if (game.result) finishTimer = setTimeout(() => finish.current(game.result), SPLASH_MS);
      else animationFrame = requestAnimationFrame(draw);
    }

    animationFrame = requestAnimationFrame(draw);
    return () => {
      active = false;
      cancelAnimationFrame(animationFrame);
      clearTimeout(finishTimer);
    };
  }, [game]);

  useEffect(() => {
    const held = keys.current;
    function press(event) {
      if (!directionKeys[event.key] || game.result) return;
      event.preventDefault();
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
  }, [game]);

  // 길게 눌러도 확대나 메뉴가 뜨지 않게 한다. React의 터치 이벤트는 passive라 직접 등록한다.
  useEffect(() => {
    const element = padElement.current;
    const keepTouch = (event) => { if (event.cancelable) event.preventDefault(); };
    element.addEventListener('touchstart', keepTouch, { passive: false });
    return () => element.removeEventListener('touchstart', keepTouch);
  }, []);

  // 방향 버튼은 누른 채 미끄러뜨려 방향을 바꿀 수 있고, 모서리를 누르면 대각선으로 간다.
  function steer(event) {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - left) / width - 0.5;
    const y = (event.clientY - top) / height - 0.5;
    const distance = Math.hypot(x, y);
    pad.current = distance < 0.08 ? { x: 0, y: 0 } : {
      x: Math.abs(x) / distance > 0.38 ? Math.sign(x) : 0,
      y: Math.abs(y) / distance > 0.38 ? Math.sign(y) : 0,
    };
    event.currentTarget.dataset.x = pad.current.x;
    event.currentTarget.dataset.y = pad.current.y;
  }

  function pressPad(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    steer(event);
  }

  function releasePad(event) {
    pad.current = { x: 0, y: 0 };
    event.currentTarget.dataset.x = 0;
    event.currentTarget.dataset.y = 0;
  }

  const { score, stage, frame, angle, hit } = status;
  return (
    <section className="game-cabinet water-cabinet" aria-labelledby="water-title">
      <header className="game-toolbar">
        <h1 className="game-location" id="water-title"><span><Droplets size={17} aria-hidden="true" /></span> 물 피하기</h1>
        <dl className="game-stats" aria-label="게임 현황">
          <div className="game-stat"><dt>단계</dt><dd>{stage}</dd></div>
          <div className="game-stat game-stat--score"><dt>점수</dt><dd>{score.toLocaleString('ko-KR')}</dd></div>
        </dl>
      </header>
      <div className="scene churu-scene water-scene" ref={scene} tabIndex={0}
        aria-label="물 피하기 경기장. 방향키로 고양이를 움직여 물방울을 피하세요.">
        <img src={background.image} className="scene-background" alt="" draggable="false" />
        <div className="scene-vignette" />
        <span ref={sprite} className={`churu-cat water-cat ${frame !== null && !hit ? 'cat-target--walking' : ''} ${hit ? 'water-cat--hit' : ''}`}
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
        {!hit && stage > 1 && <span key={stage} className="water-stage" role="status">
          {stage === WATER_ZIGZAG_STAGE ? '이제 지그재그로 와요!' : `${stage}단계`}
        </span>}
        {!hit && <div className="scene-action churu-action" style={{ '--hint-delay': `${WATER_START_MS + 2_500}ms` }}>
          <span className="game-hint water-hint"><PawPrint size={16} aria-hidden="true" />방향키로 물방울을 피하세요!</span>
        </div>}
        {children}
      </div>
      <div className="water-pad" ref={padElement} aria-hidden="true" data-x="0" data-y="0"
        onPointerDown={pressPad} onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && steer(event)}
        onPointerUp={releasePad} onPointerCancel={releasePad} onLostPointerCapture={releasePad}>
        {padArrows.map(([name, Arrow]) => <span key={name} className={`water-pad-${name}`}><Arrow size={26} strokeWidth={3} /></span>)}
      </div>
    </section>
  );
}
