import { Rotate3d } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

// Unity SkytrailCatPortraits.RenderTurns가 찍은 그림: 10도씩 36장, 6열
const FRAMES = 36;
const COLUMNS = 6;
const wrap = (angle) => ((Math.round(angle) % FRAMES) + FRAMES) % FRAMES;

// 다른 고양이를 골라도 바로 돌아가게, 처음 고양이를 받은 뒤 나머지 그림도 하나씩 미리 받아 둔다.
const warmed = new Map();
async function warm(turns) {
  for (const turn of turns) {
    if (warmed.has(turn)) continue;
    const picture = new Image();
    warmed.set(turn, picture);
    await new Promise((resolve) => {
      picture.onload = resolve;
      picture.onerror = () => { warmed.delete(turn); resolve(); };
      picture.src = turn;
    });
  }
}

// 시작 화면의 고양이를 끌어서(또는 좌우 방향키로) 돌려 본다. 정면에서는 더 선명한 image를 그대로 보여준다.
export function CatTurntable({ image, turn, turns, name }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const sheet = useRef(null);
  const angle = useRef(0);
  const drag = useRef(null);
  const coast = useRef(0);
  const [frame, setFrame] = useState(0);
  const [ready, setReady] = useState(false);
  const [turned, setTurned] = useState(false);

  useEffect(() => {
    const picture = new Image();
    let alive = true;
    picture.onload = async () => {
      // 미리 풀지 못해도 그릴 때 풀리니 그대로 쓴다.
      await picture.decode().catch(() => {});
      if (!alive) return;
      sheet.current = picture;
      setReady(true);
      warm(turns);
    };
    picture.src = turn;
    return () => {
      alive = false;
      cancelAnimationFrame(coast.current);
    };
  }, [turn, turns]);

  useEffect(() => {
    if (!ready) return;
    const { width, height } = canvas.current;
    const context = canvas.current.getContext('2d');
    context.clearRect(0, 0, width, height);
    context.drawImage(sheet.current, frame % COLUMNS * width, Math.floor(frame / COLUMNS) * height, width, height, 0, 0, width, height);
  }, [frame, ready]);

  function turnBy(steps) {
    angle.current += steps;
    setFrame(wrap(angle.current));
  }

  function start(event) {
    // 그림을 받는 중에 끌어도 각도는 기억했다가 받자마자 그만큼 돌려 보여준다.
    if (event.button !== 0) return;
    cancelAnimationFrame(coast.current);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, at: event.timeStamp, speed: 0 };
  }

  function move(event) {
    const held = drag.current;
    if (held?.id !== event.pointerId) return;
    // 고양이 너비만큼 끌면 반 바퀴 돈다.
    const steps = (held.x - event.clientX) / box.current.offsetWidth * FRAMES / 2;
    if (!steps) return;
    const elapsed = Math.max(1, event.timeStamp - held.at);
    held.speed = held.speed * .6 + steps / elapsed * .4;
    held.x = event.clientX;
    held.at = event.timeStamp;
    setTurned(true);
    turnBy(steps);
  }

  function end(event) {
    const held = drag.current;
    if (held?.id !== event.pointerId) return;
    drag.current = null;
    if (event.type !== 'pointerup' || event.timeStamp - held.at > 80 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // 놓으면 돌던 방향으로 조금 더 돌다 멈춘다.
    let speed = Math.max(-.04, Math.min(.04, held.speed));
    let last = performance.now();
    const spin = (now) => {
      const elapsed = Math.min(50, Math.max(0, now - last));
      last = now;
      turnBy(speed * elapsed);
      speed *= Math.exp(-elapsed / 260);
      if (Math.abs(speed) > .002) coast.current = requestAnimationFrame(spin);
    };
    coast.current = requestAnimationFrame(spin);
  }

  function press(event) {
    const step = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    cancelAnimationFrame(coast.current);
    setTurned(true);
    turnBy(step);
  }

  return (
    <div className="intro-cat cat-turntable" role="slider" tabIndex={0} aria-label={`${name} 돌려 보기`}
      aria-valuemin={0} aria-valuemax={350} aria-valuenow={frame * 10} aria-valuetext={`${frame * 10}도`}
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={press}>
      <div className="cat-turntable-box" ref={box}>
        <img src={image} alt="" draggable="false" hidden={ready && frame !== 0} />
        <canvas ref={canvas} width="736" height="432" aria-hidden="true" hidden={!ready || frame === 0} />
      </div>
      {!turned && <p className="cat-turntable-hint" aria-hidden="true"><Rotate3d size={16} strokeWidth={2.4} />드래그해서 돌려보기</p>}
    </div>
  );
}
