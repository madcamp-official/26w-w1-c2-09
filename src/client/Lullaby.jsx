import { useEffect, useRef, useState } from 'react';
import { Moon } from 'lucide-react';
import { Lullaby, LULLABY_MS } from '../game/lullaby.js';
import handBack from '../assets/hand-back.webp';

function position(event) {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
    at: performance.now(),
  };
}

function insideBack({ x, y }) {
  return ((x - 0.5) / 0.36) ** 2 + ((y - 0.60) / 0.27) ** 2 <= 1;
}

export function LullabyGame({ character, background, onFinish, children }) {
  const [engine] = useState(() => new Lullaby(performance.now()));
  const [state, setState] = useState({ rest: 0, fast: false, seconds: LULLABY_MS / 1_000, result: null });
  const [hand, setHand] = useState(null);
  const pointer = useRef(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;

  useEffect(() => {
    let last = performance.now();
    let frame;
    function draw(now) {
      const next = engine.snapshot(now, now - last);
      last = now;
      setState((previous) => next.rest === previous.rest && next.fast === previous.fast && next.seconds === previous.seconds
        && next.result === previous.result ? previous : next);
      if (next.result) finish.current(next.result);
      else frame = requestAnimationFrame(draw);
    }
    function end() {
      pointer.current = null;
      setHand(null);
    }
    frame = requestAnimationFrame(draw);
    window.addEventListener('blur', end);
    document.addEventListener('visibilitychange', end);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('blur', end);
      document.removeEventListener('visibilitychange', end);
    };
  }, [engine]);

  function stroke(event, first) {
    const point = position(event);
    if (first) {
      if (event.button !== 0 || pointer.current || !insideBack(point)) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
    } else {
      const previous = pointer.current;
      if (previous?.id !== event.pointerId) return;
      if (insideBack(point) && insideBack(previous)) {
        engine.stroke(point.x - previous.x, point.y - previous.y, point.at - previous.at, point.at);
      }
    }
    pointer.current = { ...point, id: event.pointerId };
    setHand(insideBack(point) ? point : null);
  }

  function release(event) {
    if (event.pointerId !== pointer.current?.id) return;
    pointer.current = null;
    setHand(null);
  }

  return (
    <section className="game-cabinet" aria-labelledby="nap-location">
      <header className="game-toolbar">
        <h1 id="nap-location" className="game-location"><span><Moon size={17} /></span> {character.name}의 낮잠</h1>
        <dl className="game-stats">
          <div className="game-stat"><dt>시간</dt><dd>{state.seconds}초</dd></div>
          <div className="game-stat game-stat--score"><dt>잠들기</dt><dd>{state.rest}%</dd></div>
        </dl>
      </header>
      <div className="nap-progress"><progress max={100} value={state.rest} aria-label="잠들기 진행률" /></div>
      <div className={`scene nap-scene ${state.fast ? 'nap-scene--fast' : ''}`}>
        <img src={background.image} alt="" className="scene-background" draggable="false" />
        <div className="scene-vignette" />
        <button type="button" className="cat-target nap-cat" disabled={Boolean(state.result)}
          aria-label={`${character.name}의 등을 눌러 좌우로 천천히 쓰다듬기`}
          onPointerDown={(event) => stroke(event, true)} onPointerMove={(event) => stroke(event, false)}
          onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
          onContextMenu={(event) => event.preventDefault()}>
          <span className="cat-shadow" />
          <img className="nap-cat-art" src={character.idle} alt="" draggable="false" />
          {state.rest >= 55 && <span className="nap-zzz" aria-hidden="true">Zzz</span>}
          {hand && !state.result && <img className="nap-hand" src={handBack} alt="" draggable="false"
            style={{ left: `${hand.x * 100}%`, top: `${hand.y * 100}%` }} />}
        </button>
        <div className="scene-action"><span className="game-hint" aria-live="polite">
          <Moon size={17} />{state.fast ? '너무 빨라요. 손을 천천히 움직이세요.' : '등을 누른 채 좌우로 천천히 움직이세요.'}
        </span></div>
        {children}
      </div>
    </section>
  );
}
