import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Fish, PawPrint, Sparkles } from 'lucide-react';
import { CHURU_FLOOR, CHURU_HEIGHT, CHURU_MIN_HEIGHT, CHURU_POINTS, PACKET_ASPECT, ChuruCat, ChuruGame } from '../game/churu.js';
import packetAsset from '../assets/churu-packet.webp';
import { WalkingSprites } from './CatSprites.jsx';

const position = ({ x, y }) => ({ left: `${x * 100}%`, top: `${y * 100}%` });
const DRAG_START_PX = 6;
const directionKeys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function ChuruCatch({ character, background, onFinish, children }) {
  const [game] = useState(() => new ChuruGame());
  const [cat] = useState(() => new ChuruCat());
  const [state, setState] = useState(() => game.snapshot(performance.now()));
  const [actor, setActor] = useState({ x: cat.x, y: cat.y, frame: cat.frame, angle: cat.angle, destination: cat.destination });
  const cabinet = useRef(null);
  const scene = useRef(null);
  const sprite = useRef(null);
  const packet = useRef(null);
  // 고양이를 누르고 있는 포인터. moved는 탭이 아니라 드래그로 판정됐는지 나타낸다.
  const grab = useRef(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;

  useLayoutEffect(() => {
    const { top, bottom } = cabinet.current.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) {
      cabinet.current.scrollIntoView({ block: 'start' });
    }
  }, []);

  useEffect(() => {
    let animationFrame;
    let last = performance.now();
    const board = scene.current;

    function draw(now) {
      const width = board.clientWidth;
      const height = board.clientHeight;
      const catWidth = sprite.current.offsetWidth;
      cat.advance(now - last, width, height, catWidth);
      last = now;

      const latest = game.snapshot(now, cat, width, height, catWidth);
      const { x, y, frame, angle, destination } = cat;
      setActor((previous) => previous.x === x && previous.y === y && previous.frame === frame
        && previous.angle === angle && previous.destination === destination
        ? previous : { x, y, frame, angle, destination });
      setState((previous) => previous.packet === latest.packet && previous.bonus === latest.bonus
        && previous.result === latest.result ? previous : latest);
      if (latest.result) finish.current(latest.result);
      else animationFrame = requestAnimationFrame(draw);
    }

    animationFrame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animationFrame);
  }, [game, cat]);

  // 이미지를 다 받은 뒤 시작해야 느린 회선에서 첫 츄르가 안 보인 채 떨어지지 않는다.
  useEffect(() => {
    let active = true;
    const start = () => { if (active) game.start(performance.now()); };
    packet.current.decode().then(start, start);
    return () => { active = false; };
  }, [game]);

  function aim(event) {
    if (game.result || event.button !== 0 || cat.dragging) return;
    const { left, top, width, height } = scene.current.getBoundingClientRect();
    cat.aim((event.clientX - left) / width, (event.clientY - top) / height);
  }

  function grabCat(event) {
    if (game.result || event.button !== 0 || grab.current?.active) return;
    const { left, top, width, height } = scene.current.getBoundingClientRect();
    grab.current = {
      id: event.pointerId, active: true, moved: false, startX: event.clientX, startY: event.clientY,
      offsetX: event.clientX - (left + cat.x * width), offsetY: event.clientY - (top + cat.y * height),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function dragCat(event) {
    const held = grab.current;
    if (!held?.active || held.id !== event.pointerId || game.result) return;
    if (!held.moved && Math.hypot(event.clientX - held.startX, event.clientY - held.startY) < DRAG_START_PX) return;
    held.moved = true;
    cat.dragging = true;
    const { left, top, width, height } = scene.current.getBoundingClientRect();
    cat.aim((event.clientX - held.offsetX - left) / width, (event.clientY - held.offsetY - top) / height);
  }

  function dropCat(event) {
    if (grab.current?.id !== event.pointerId) return;
    grab.current.active = false;
    cat.dragging = false;
  }

  // 드래그를 끝낼 때 따라오는 클릭이 이동 명령이 되지 않게 막는다.
  function clickCat(event) {
    if (grab.current?.moved) event.stopPropagation();
    grab.current = null;
  }

  function steer(event) {
    const direction = directionKeys[event.key];
    if (!direction || game.result || cat.dragging) return;
    event.preventDefault();
    cat.aim(
      cat.destination.x + direction[0] * 54 / scene.current.clientWidth,
      cat.destination.y + direction[1] * 54 / scene.current.clientHeight,
    );
  }

  return (
    <section className="game-cabinet churu-cabinet" ref={cabinet} aria-labelledby="churu-title">
      <header className="game-toolbar">
        <h1 className="game-location" id="churu-title"><span><Fish size={17} aria-hidden="true" /></span> 츄르 줍기</h1>
        <dl className="game-stats" aria-label="게임 현황">
          <div className="game-stat"><dt>잡은 츄르</dt><dd>{state.caught}개</dd></div>
          <div className="game-stat game-stat--score"><dt>점수</dt><dd>{state.score.toLocaleString('ko-KR')}</dd></div>
        </dl>
      </header>
      <div className="scene churu-scene" ref={scene} tabIndex={0}
        aria-label="츄르 경기장. 누르거나 고양이를 드래그하거나 방향키로 고양이를 움직이세요."
        onClick={aim} onKeyDown={steer}
        style={{
          '--churu-floor': `${CHURU_FLOOR * 100}%`,
          '--churu-height': `max(${CHURU_MIN_HEIGHT}px, ${CHURU_HEIGHT * 100}%)`,
          '--churu-aspect': PACKET_ASPECT,
        }}>
        <img src={background.image} className="scene-background" alt="" draggable="false" />
        <div className="scene-vignette" />
        <div className="churu-floor" aria-hidden="true" />
        <img ref={packet} className="churu-packet" src={packetAsset} alt="떨어지는 츄르" draggable="false"
          style={state.packet ? position(state.packet) : { visibility: 'hidden' }} />
        {actor.frame !== null && !cat.dragging && !state.result && <span className="churu-destination" aria-hidden="true"
          style={position(actor.destination)} />}
        <span ref={sprite} className={`churu-cat ${actor.frame !== null && !state.result ? 'cat-target--walking' : ''}`}
          onPointerDown={grabCat} onPointerMove={dragCat} onPointerUp={dropCat}
          onPointerCancel={dropCat} onLostPointerCapture={dropCat} onClick={clickCat}
          aria-hidden="true" style={{ ...position(actor), '--walk-angle': `${actor.angle}deg` }}>
          <span className="cat-shadow" />
          <img className="cat-pose cat-pose--visible churu-cat-idle" src={character.idle} alt="" draggable="false" />
          <WalkingSprites character={character} step={actor.frame ?? undefined} />
        </span>
        {state.bonus && !state.result && <span className="churu-bonus" role="status" style={position(state.bonus)}>
          <Sparkles size={15} aria-hidden="true" /> 보너스! +{CHURU_POINTS}
        </span>}
        {!state.result && <div className="scene-action churu-action">
          <span className="game-hint"><PawPrint size={16} aria-hidden="true" />누르거나 끌어서 츄르를 받으세요. 놓치면 끝!</span>
        </div>}
        {children}
      </div>
    </section>
  );
}
