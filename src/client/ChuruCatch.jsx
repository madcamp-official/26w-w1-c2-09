import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useGameClock } from './useGameClock.js';
import { Fish, PawPrint } from 'lucide-react';
import { CHURU_FLOOR, JUNK_SIZE, MAX_JUNK, TREATS, ChuruCat, ChuruGame } from '../game/churu.js';
import { CatRest } from '../game/walk.js';
import packetAsset from '../assets/churu-packet.webp';
import fishAsset from '../assets/catalog/props/fish.webp';
import { RestingSprites, WalkingSprites } from './CatSprites.jsx';

const position = ({ x, y }) => ({ left: `${x * 100}%`, top: `${y * 100}%` });
const treatImages = [
  { kind: 'churu', src: packetAsset, alt: '떨어지는 츄르' },
  { kind: 'fish', src: fishAsset, alt: '떨어지는 물고기' },
];
// 막 멈춰서 아직 자세를 잡지 않은 고양이가 서 있는 걷기 그림
const STANDING_FRAME = 1;
const directionKeys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function ChuruCatch({ character, background, mode, onFinish, onScore, children, paused = false }) {
  const clock = useGameClock(paused);
  const [game] = useState(() => new ChuruGame(mode));
  const [cat] = useState(() => new ChuruCat());
  const [rest] = useState(() => new CatRest(performance.now()));
  const [state, setState] = useState(() => game.snapshot(performance.now()));
  const [actor, setActor] = useState({ frame: cat.frame, angle: cat.angle, destination: null, pose: 'sit' });
  const scene = useRef(null);
  const sprite = useRef(null);
  const treats = useRef([]);
  const junk = useRef([]);
  // 경기장을 마지막으로 누른 포인터. 다른 손가락으로 누르면 그 손가락이 이어받는다.
  const grab = useRef(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;
  const report = useRef(onScore);
  report.current = onScore;

  // 손가락보다 한 박자 늦지 않도록 React 렌더링을 기다리지 않고 바로 옮긴다.
  const placeCat = useCallback(() => {
    const { clientWidth, clientHeight } = scene.current;
    sprite.current.style.translate = `calc(${cat.x * clientWidth}px - 50%) calc(${cat.y * clientHeight}px - 50%)`;
  }, [cat]);

  const placeTreat = useCallback((packet) => {
    const { clientWidth, clientHeight } = scene.current;
    treatImages.forEach(({ kind }, index) => {
      const { style } = treats.current[index];
      const falling = packet?.kind === kind;
      style.visibility = falling ? 'visible' : 'hidden';
      if (falling) style.translate = `calc(${packet.x * clientWidth}px - 50%) calc(${packet.y * clientHeight}px - 50%)`;
    });
  }, []);

  const placeJunk = useCallback((items) => {
    const { clientWidth, clientHeight } = scene.current;
    junk.current.forEach((element, index) => {
      const item = items[index];
      element.style.visibility = item ? 'visible' : 'hidden';
      if (!item) return;
      if (element.textContent !== item.icon) element.firstChild.textContent = item.icon;
      element.style.translate = `calc(${item.x * clientWidth}px - 50%) calc(${item.y * clientHeight}px - 50%)`;
    });
  }, []);

  useLayoutEffect(placeCat, [placeCat]);
  useLayoutEffect(() => {
    if (paused) {
      grab.current = null;
      cat.aim(cat.x, cat.y);
    } else scene.current.focus({ preventScroll: true });
  }, [cat, paused]);

  useLayoutEffect(() => {
    let animationFrame;
    let last = clock.now();
    let reported = 0;
    const board = scene.current;

    function draw() {
      if (clock.pausedAt !== null) {
        animationFrame = requestAnimationFrame(draw);
        return;
      }
      const now = clock.now();
      const width = board.clientWidth;
      const height = board.clientHeight;
      const catWidth = sprite.current.offsetWidth;
      cat.advance(now - last, width, height, catWidth);
      last = now;
      placeCat();

      const latest = game.snapshot(now, cat, width, height, catWidth);
      placeTreat(latest.packet);
      placeJunk(latest.junk);
      const { frame, angle } = cat;
      const destination = frame === null || cat.following ? null : cat.destination;
      // 손에 잡혀 있는 동안에는 쉬는 자세로 바꾸지 않는다.
      const pose = rest.advance(now, frame !== null || grab.current !== null);
      setActor((previous) => previous.frame === frame && previous.angle === angle
        && previous.destination === destination && previous.pose === pose
        ? previous : { frame, angle, destination, pose });
      setState((previous) => previous.bonus === latest.bonus && previous.result === latest.result
        && previous.seconds === latest.seconds && previous.sick === latest.sick ? previous : latest);
      if (latest.score !== reported) report.current?.(reported = latest.score);
      if (latest.result) finish.current(latest.result);
      else animationFrame = requestAnimationFrame(draw);
    }

    animationFrame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animationFrame);
  }, [game, cat, rest, placeCat, placeTreat, placeJunk, clock]);

  // 길게 누르기 같은 휴대폰 기본 동작이 드래그를 끊지 않게 한다. React의 터치 이벤트는 passive라 직접 등록한다.
  useEffect(() => {
    const board = scene.current;
    const keepTouch = (event) => { if (!game.result && event.cancelable) event.preventDefault(); };
    board.addEventListener('touchstart', keepTouch, { passive: false });
    return () => board.removeEventListener('touchstart', keepTouch);
  }, [game]);

  // 이미지를 다 받은 뒤 시작해야 느린 회선에서 첫 간식이 안 보인 채 떨어지지 않는다.
  useEffect(() => {
    let active = true;
    const start = () => { if (active) game.start(clock.now()); };
    Promise.allSettled(treats.current.map((image) => image.decode())).then(start);
    return () => { active = false; };
  }, [game, clock]);

  function pointIn(event) {
    const { left, top, width, height } = scene.current.getBoundingClientRect();
    return { x: (event.clientX - left) / width, y: (event.clientY - top) / height, width, height };
  }

  function press(event) {
    if (game.result || event.button !== 0) return;
    scene.current.focus({ preventScroll: true });
    const { x, y, width, height } = pointIn(event);
    const reach = sprite.current.offsetWidth * 0.6;
    const onCat = Math.hypot((x - cat.x) * width, (y - cat.y) * height) <= reach;
    // 고양이를 잡았으면 잡은 지점을 유지하고, 바깥을 눌렀으면 손을 떼기를 기다리지 않고 바로 데려온다.
    grab.current = { id: event.pointerId, offsetX: onCat ? x - cat.x : 0, offsetY: onCat ? y - cat.y : 0 };
    if (onCat) cat.call(cat.x, cat.y);
    else cat.call(x, y);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event) {
    const held = grab.current;
    if (held?.id !== event.pointerId || game.result) return;
    const { x, y } = pointIn(event);
    cat.drag(x - held.offsetX, y - held.offsetY);
    placeCat();
  }

  function release(event) {
    if (grab.current?.id === event.pointerId) grab.current = null;
  }

  function steer(event) {
    const direction = directionKeys[event.key];
    if (!direction || game.result || grab.current) return;
    event.preventDefault();
    cat.aim(
      cat.destination.x + direction[0] * 54 / scene.current.clientWidth,
      cat.destination.y + direction[1] * 54 / scene.current.clientHeight,
    );
  }

  return (
    <section className="game-cabinet churu-cabinet" aria-labelledby="churu-title">
      <header className="game-toolbar">
        <h1 className="game-location" id="churu-title"><span><Fish size={17} aria-hidden="true" /></span> 츄르 먹기</h1>
        <dl className="game-stats" aria-label="게임 현황">
          {mode.seconds && <div className="game-stat"><dt>시간</dt><dd>{state.seconds}초</dd></div>}
          <div className="game-stat"><dt>잡은 간식</dt><dd>{state.caught}개</dd></div>
          <div className="game-stat game-stat--score"><dt>점수</dt><dd>{state.score.toLocaleString('ko-KR')}</dd></div>
        </dl>
      </header>
      <div className={`scene churu-scene ${state.result ? '' : 'churu-scene--playing'}`} ref={scene} tabIndex={0}
        aria-label="츄르 경기장. 누르거나 드래그하거나 방향키로 고양이를 움직이세요."
        onPointerDown={press} onPointerMove={move} onPointerUp={release}
        onPointerCancel={release} onLostPointerCapture={release} onKeyDown={steer}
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
            }} />
        ))}
        {Array.from({ length: MAX_JUNK }, (_, index) => (
          <span key={index} ref={(element) => { junk.current[index] = element; }} className="churu-packet churu-junk" aria-hidden="true"
            style={{ height: `max(${JUNK_SIZE.minHeight}px, ${JUNK_SIZE.height * 100}%)`, aspectRatio: JUNK_SIZE.aspect }}><span /></span>
        ))}
        {actor.destination && !state.result && <span className="churu-destination" aria-hidden="true"
          style={position(actor.destination)} />}
        <span ref={sprite} className={`churu-cat ${actor.pose === null && !state.result ? 'cat-target--walking' : ''} ${state.sick ? 'churu-cat--sick' : ''}`}
          aria-hidden="true" style={{ '--walk-angle': `${actor.angle}deg` }}>
          <span className="cat-shadow" />
          <RestingSprites character={character} pose={actor.pose ?? 'sit'} />
          <WalkingSprites character={character} step={actor.frame ?? STANDING_FRAME} />
          {state.sick && <span className="churu-sick">🤢</span>}
        </span>
        {state.bonus && !state.result && <span key={state.bonus.id} className={`churu-bonus churu-bonus--${state.bonus.sick ? 'sick' : state.bonus.missed ? 'missed' : state.bonus.kind}`} role="status"
          style={{ ...position(state.bonus), top: `max(70px, ${state.bonus.y * 100}%)` }}>
          {state.bonus.sick ? '우웩! 배탈 났어' : state.bonus.missed ? '놓쳤다!' : `+${state.bonus.points}`}
        </span>}
        {!state.result && <div className="scene-action churu-action">
          <span className="game-hint"><PawPrint size={16} aria-hidden="true" />간식만 받고 빨간 건 피하세요! {mode.seconds || mode.targetScore ? '놓쳐도 계속!' : '놓치면 끝!'}</span>
        </div>}
        {children}
      </div>
    </section>
  );
}
