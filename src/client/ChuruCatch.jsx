import { useEffect, useRef, useState } from 'react';
import { Fish, PawPrint, Sparkles } from 'lucide-react';
import { CHURU_FLOOR, CHURU_HEIGHT, CHURU_POINTS, ChuruGame } from '../game/churu.js';
import packetAsset from '../assets/churu-packet.webp';

const clamp = (value) => Math.max(0, Math.min(1, value));
const position = ({ x, y }) => ({ left: `${x * 100}%`, top: `${y * 100}%` });

export function ChuruCatch({ character, background, onFinish, children }) {
  const [game] = useState(() => new ChuruGame(performance.now()));
  const [state, setState] = useState(() => game.snapshot(performance.now()));
  const [cursor, setCursor] = useState(null);
  const scene = useRef(null);
  const cursorRef = useRef(null);
  const touch = useRef(null);
  const finish = useRef(onFinish);
  const reported = useRef(false);
  finish.current = onFinish;

  function show(latest) {
    setState((previous) => previous.packet === latest.packet && previous.bonus === latest.bonus
      && previous.result === latest.result ? previous : latest);
    if (latest.result && !reported.current) {
      reported.current = true;
      finish.current(latest.result);
    }
  }

  function updateCursor(point) {
    cursorRef.current = point;
    setCursor(point);
    if (point && scene.current) {
      const { clientWidth, clientHeight } = scene.current;
      show(game.snapshot(performance.now(), point, clientWidth, clientHeight));
    }
  }

  useEffect(() => {
    let frame;
    const board = scene.current;
    function draw(now) {
      const latest = game.snapshot(now, cursorRef.current, board.clientWidth, board.clientHeight);
      // Keep the final packet on the floor if an input event already ended the game.
      if (!reported.current) show(latest);
      if (!latest.result) frame = requestAnimationFrame(draw);
    }

    function clear() {
      touch.current = null;
      updateCursor(null);
    }
    frame = requestAnimationFrame(draw);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
    };
  }, [game]);

  function move(event) {
    if (game.result || (event.pointerType !== 'mouse' && touch.current !== event.pointerId)) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    updateCursor({ x: clamp((event.clientX - left) / width), y: clamp((event.clientY - top) / height) });
  }

  function startTouch(event) {
    if (event.pointerType === 'mouse' || touch.current !== null || game.result) return;
    touch.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    move(event);
  }

  function endTouch(event) {
    if (touch.current !== event.pointerId) return;
    touch.current = null;
    updateCursor(null);
  }

  function steer(event) {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (!direction || game.result) return;
    event.preventDefault();
    const current = cursorRef.current ?? { x: 0.5, y: 0.72 };
    updateCursor({
      x: clamp(current.x + direction[0] * 24 / scene.current.clientWidth),
      y: clamp(current.y + direction[1] * 24 / scene.current.clientHeight),
    });
  }

  return (
    <section className="game-cabinet" aria-labelledby="churu-title">
      <header className="game-toolbar">
        <h1 className="game-location" id="churu-title"><span><Fish size={17} aria-hidden="true" /></span> 츄르 줍기</h1>
        <dl className="game-stats" aria-label="게임 현황">
          <div className="game-stat"><dt>잡은 츄르</dt><dd>{state.caught}개</dd></div>
          <div className="game-stat game-stat--score"><dt>점수</dt><dd>{state.score.toLocaleString('ko-KR')}</dd></div>
        </dl>
      </header>
      <div className={`scene churu-scene ${state.result ? 'churu-scene--finished' : ''}`}
        ref={scene} tabIndex={0} aria-label="츄르 경기장. 포인터나 방향키로 고양이를 움직이세요."
        onKeyDown={steer} onPointerEnter={move} onPointerMove={move} onPointerDown={startTouch}
        onPointerLeave={(event) => { if (event.pointerType === 'mouse') updateCursor(null); }}
        onPointerUp={endTouch} onPointerCancel={endTouch} onLostPointerCapture={endTouch}
        style={{ '--churu-floor': `${CHURU_FLOOR * 100}%`, '--churu-height': `${CHURU_HEIGHT * 100}%` }}>
        <img src={background.image} className="scene-background" alt="" draggable="false" />
        <div className="scene-vignette" />
        <div className="churu-floor" aria-hidden="true" />
        {state.packet && <img className="churu-packet" src={packetAsset} alt="떨어지는 츄르" draggable="false"
          style={position(state.packet)} />}
        {cursor && !state.result && <span className="churu-cursor" aria-hidden="true" style={position(cursor)}>
          <img src={character.walk[0]} alt="" draggable="false" /><i />
        </span>}
        {state.bonus && !state.result && <span className="churu-bonus" role="status" style={position(state.bonus)}>
          <Sparkles size={15} aria-hidden="true" /> 보너스! +{CHURU_POINTS}
        </span>}
        {!state.result && <div className="scene-action churu-action">
          <span className="game-hint"><PawPrint size={16} aria-hidden="true" />고양이 커서로 츄르를 받으세요. 놓치면 끝!</span>
        </div>}
        {children}
      </div>
    </section>
  );
}
