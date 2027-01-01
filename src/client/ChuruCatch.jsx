import { useEffect, useRef, useState } from 'react';
import { Fish, PawPrint, Sparkles } from 'lucide-react';
import { CHURU_FLOOR, CHURU_HEIGHT, CHURU_POINTS, ChuruCat, ChuruGame } from '../game/churu.js';
import packetAsset from '../assets/churu-packet.webp';

const position = ({ x, y }) => ({ left: `${x * 100}%`, top: `${y * 100}%` });
const directionKeys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function ChuruCatch({ character, background, onFinish, children }) {
  const [game] = useState(() => new ChuruGame(performance.now()));
  const [cat] = useState(() => new ChuruCat());
  const [state, setState] = useState(() => game.snapshot(performance.now()));
  const [actor, setActor] = useState({ x: cat.x, y: cat.y, frame: cat.frame, angle: cat.angle, destination: cat.destination });
  const scene = useRef(null);
  const sprite = useRef(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;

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

  function aim(event) {
    if (game.result || event.button !== 0) return;
    const { left, top, width, height } = scene.current.getBoundingClientRect();
    cat.aim((event.clientX - left) / width, (event.clientY - top) / height);
  }

  function steer(event) {
    const direction = directionKeys[event.key];
    if (!direction || game.result) return;
    event.preventDefault();
    cat.aim(
      cat.destination.x + direction[0] * 54 / scene.current.clientWidth,
      cat.destination.y + direction[1] * 54 / scene.current.clientHeight,
    );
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
      <div className="scene churu-scene" ref={scene} tabIndex={0}
        aria-label="츄르 경기장. 클릭하거나 방향키를 눌러 고양이를 움직이세요."
        onClick={aim} onKeyDown={steer}
        style={{ '--churu-floor': `${CHURU_FLOOR * 100}%`, '--churu-height': `${CHURU_HEIGHT * 100}%` }}>
        <img src={background.image} className="scene-background" alt="" draggable="false" />
        <div className="scene-vignette" />
        <div className="churu-floor" aria-hidden="true" />
        {state.packet && <img className="churu-packet" src={packetAsset} alt="떨어지는 츄르" draggable="false"
          style={position(state.packet)} />}
        {actor.frame !== null && !state.result && <span className="churu-destination" aria-hidden="true"
          style={position(actor.destination)} />}
        <span ref={sprite} className={`churu-cat ${actor.frame !== null && !state.result ? 'cat-target--walking' : ''}`}
          aria-hidden="true" style={{ ...position(actor), '--walk-angle': `${actor.angle}deg` }}>
          <span className="cat-shadow" />
          <img className="cat-pose cat-pose--visible churu-cat-idle" src={character.idle} alt="" draggable="false" />
          <span className="cat-walk" data-step={actor.frame ?? undefined}>
            {character.walk.map((asset, frame) => (
              <img key={frame} src={asset} alt="" draggable="false" data-frame={frame} />
            ))}
          </span>
        </span>
        {state.bonus && !state.result && <span className="churu-bonus" role="status" style={position(state.bonus)}>
          <Sparkles size={15} aria-hidden="true" /> 보너스! +{CHURU_POINTS}
        </span>}
        {!state.result && <div className="scene-action churu-action">
          <span className="game-hint"><PawPrint size={16} aria-hidden="true" />이동할 곳을 눌러 츄르를 받으세요. 놓치면 끝!</span>
        </div>}
        {children}
      </div>
    </section>
  );
}
