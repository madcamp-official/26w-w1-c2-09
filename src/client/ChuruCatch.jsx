import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Fish, PawPrint } from 'lucide-react';
import { CHURU_FLOOR, TREATS, ChuruCat, ChuruGame } from '../game/churu.js';
import { CatRest } from '../game/walk.js';
import packetAsset from '../assets/churu-packet.webp';
import fishAsset from '../assets/catalog/props/fish.webp';
import { RestingSprites, WalkingSprites } from './CatSprites.jsx';

const position = ({ x, y }) => ({ left: `${x * 100}%`, top: `${y * 100}%` });
const treatImages = [
  { kind: 'churu', src: packetAsset, alt: '떨어지는 츄르' },
  { kind: 'fish', src: fishAsset, alt: '떨어지는 물고기' },
];
const DRAG_START_PX = 6;
// 막 멈춰서 아직 자세를 잡지 않은 고양이가 서 있는 걷기 그림
const STANDING_FRAME = 1;
const directionKeys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function ChuruCatch({ character, background, onFinish, children }) {
  const [game] = useState(() => new ChuruGame());
  const [cat] = useState(() => new ChuruCat());
  const [rest] = useState(() => new CatRest(performance.now()));
  const [state, setState] = useState(() => game.snapshot(performance.now()));
  const [actor, setActor] = useState({ x: cat.x, y: cat.y, frame: cat.frame, angle: cat.angle, destination: cat.destination, pose: 'sit' });
  const cabinet = useRef(null);
  const scene = useRef(null);
  const sprite = useRef(null);
  const treats = useRef([]);
  // 경기장을 누르고 있는 포인터. moved는 탭이 아니라 드래그로 판정됐는지 나타낸다.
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
      const pose = rest.advance(now, frame !== null);
      setActor((previous) => previous.x === x && previous.y === y && previous.frame === frame
        && previous.angle === angle && previous.destination === destination && previous.pose === pose
        ? previous : { x, y, frame, angle, destination, pose });
      setState((previous) => previous.packet === latest.packet && previous.bonus === latest.bonus
        && previous.result === latest.result ? previous : latest);
      if (latest.result) finish.current(latest.result);
      else animationFrame = requestAnimationFrame(draw);
    }

    animationFrame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animationFrame);
  }, [game, cat, rest]);

  // 이미지를 다 받은 뒤 시작해야 느린 회선에서 첫 간식이 안 보인 채 떨어지지 않는다.
  useEffect(() => {
    let active = true;
    const start = () => { if (active) game.start(performance.now()); };
    Promise.allSettled(treats.current.map((image) => image.decode())).then(start);
    return () => { active = false; };
  }, [game]);

  function pointIn(event) {
    const { left, top, width, height } = scene.current.getBoundingClientRect();
    return { x: (event.clientX - left) / width, y: (event.clientY - top) / height, width, height };
  }

  function press(event) {
    if (game.result || event.button !== 0 || grab.current?.active) return;
    const { x, y, width, height } = pointIn(event);
    const reach = sprite.current.offsetWidth * 0.6;
    const onCat = Math.hypot((x - cat.x) * width, (y - cat.y) * height) <= reach;
    grab.current = {
      id: event.pointerId, active: true, moved: false, startX: event.clientX, startY: event.clientY,
      // 고양이를 잡았으면 잡은 지점을 유지하고, 바깥을 눌렀으면 손가락 위치로 데려온다.
      offsetX: onCat ? x - cat.x : 0, offsetY: onCat ? y - cat.y : 0,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event) {
    const held = grab.current;
    if (!held?.active || held.id !== event.pointerId || game.result) return;
    if (!held.moved && Math.hypot(event.clientX - held.startX, event.clientY - held.startY) < DRAG_START_PX) return;
    held.moved = true;
    const { x, y } = pointIn(event);
    cat.drag(x - held.offsetX, y - held.offsetY);
  }

  function release(event) {
    if (grab.current?.id === event.pointerId) grab.current.active = false;
  }

  function aim(event) {
    // 드래그를 끝낼 때 따라오는 클릭은 이동 명령이 아니다.
    if (game.result || event.button !== 0 || grab.current?.active || grab.current?.moved) return;
    const { x, y } = pointIn(event);
    cat.aim(x, y);
  }

  function steer(event) {
    const direction = directionKeys[event.key];
    if (!direction || game.result || grab.current?.active) return;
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
          <div className="game-stat"><dt>잡은 간식</dt><dd>{state.caught}개</dd></div>
          <div className="game-stat game-stat--score"><dt>점수</dt><dd>{state.score.toLocaleString('ko-KR')}</dd></div>
        </dl>
      </header>
      <div className={`scene churu-scene ${state.result ? '' : 'churu-scene--playing'}`} ref={scene} tabIndex={0}
        aria-label="츄르 경기장. 누르거나 드래그하거나 방향키로 고양이를 움직이세요."
        onPointerDown={press} onPointerMove={move} onPointerUp={release}
        onPointerCancel={release} onLostPointerCapture={release} onClick={aim} onKeyDown={steer}
        style={{
          '--churu-floor': `${CHURU_FLOOR * 100}%`,
        }}>
        <img src={background.image} className="scene-background" alt="" draggable="false" />
        <div className="scene-vignette" />
        <div className="churu-floor" aria-hidden="true" />
        {treatImages.map(({ kind, src, alt }, index) => (
          <img key={kind} ref={(image) => { treats.current[index] = image; }} className="churu-packet" src={src} alt={alt} draggable="false"
            style={{
              height: `max(${TREATS[kind].minHeight}px, ${TREATS[kind].height * 100}%)`, aspectRatio: TREATS[kind].aspect,
              ...(state.packet?.kind === kind ? position(state.packet) : { visibility: 'hidden' }),
            }} />
        ))}
        {actor.frame !== null && !cat.following && !state.result && <span className="churu-destination" aria-hidden="true"
          style={position(actor.destination)} />}
        <span ref={sprite} className={`churu-cat ${actor.pose === null && !state.result ? 'cat-target--walking' : ''}`}
          aria-hidden="true" style={{ ...position(actor), '--walk-angle': `${actor.angle}deg` }}>
          <span className="cat-shadow" />
          <RestingSprites character={character} pose={actor.pose ?? 'sit'} />
          <WalkingSprites character={character} step={actor.frame ?? STANDING_FRAME} />
        </span>
        {state.bonus && !state.result && <span key={state.caught} className={`churu-bonus churu-bonus--${state.bonus.kind}`} role="status"
          style={{ ...position(state.bonus), top: `max(70px, ${state.bonus.y * 100}%)` }}>
          +{state.bonus.points}
        </span>}
        {!state.result && <div className="scene-action churu-action">
          <span className="game-hint"><PawPrint size={16} aria-hidden="true" />누르거나 끌어서 츄르와 물고기를 받으세요. 놓치면 끝!</span>
        </div>}
        {children}
      </div>
    </section>
  );
}
