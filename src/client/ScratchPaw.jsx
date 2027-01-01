import { useEffect, useRef } from 'react';
import pawImage from '../assets/mochi-scratch-paw.webp';
import './scratch.css';

// 냥냥펀치: 팔꿈치를 굽혀 앞발을 들고, 어깨로 내질러 두 번 툭툭 친 뒤 크게 할퀸다.
// 좌표는 627px 고양이 그림 기준. e 팔꿈치, w 손목, a 발 기울기, f 발 방향(1 발등, -1 발바닥), s 발 크기
const SHOULDER = [462, 428];
const REST = { e: [468, 462], w: [480, 500], a: 0, f: 1, s: 1 };
const COCKED = { e: [552, 452], w: [548, 352], a: -10, f: -0.8, s: 1.15 };
const KEYS = [
  { t: 0, ...REST },
  { t: 140, ...REST },
  { t: 260, e: [534, 486], w: [512, 420], a: 14, f: 0.75, s: 1.05, ease: 'inOut' },
  { t: 360, ...COCKED, ease: 'out' },
  { t: 425, e: [500, 420], w: [424, 352], a: 8, f: -1, s: 1.95, ease: 'in' },
  { t: 470, e: [496, 428], w: [414, 384], a: 12, f: -0.94, s: 1.9 },
  { t: 560, ...COCKED, ease: 'inOut' },
  { t: 625, e: [480, 412], w: [352, 326], a: 12, f: -1, s: 2.05, ease: 'in' },
  { t: 670, e: [476, 422], w: [342, 362], a: 16, f: -0.94, s: 2 },
  { t: 850, e: [578, 420], w: [584, 276], a: -24, f: -0.85, s: 1.35, ease: 'inOut' },
  { t: 930, e: [582, 414], w: [592, 262], a: -28, f: -0.85, s: 1.4, ease: 'out' },
  { t: 1_000, e: [540, 340], w: [470, 230], a: 4, f: -1, s: 2.5, ease: 'in' },
  { t: 1_110, e: [420, 420], w: [214, 474], a: 34, f: -1, s: 2.7 },
  { t: 1_190, e: [414, 440], w: [188, 506], a: 42, f: -0.9, s: 2.45, ease: 'out' },
  { t: 1_350, e: [482, 480], w: [448, 482], a: 14, f: 0.8, s: 1.2, ease: 'inOut' },
  { t: 1_500, ...REST, ease: 'inOut' },
];
const DURATION = KEYS.at(-1).t;
const EASE = { in: (k) => k * k, out: (k) => 1 - (1 - k) ** 2, inOut: (k) => k * k * (3 - 2 * k) };
// 앞발이 화면 쪽으로 커지면 고양이 그림 밖으로 나가서 캔버스를 둘레만큼 넓게 잡는다.
const SIZE = 627;
const MARGIN = 250;
// 휴대폰에서도 매끄럽게 그리도록 캔버스는 실제로 보이는 크기에 맞춰 줄인다.
const RESOLUTION = 0.65;
const CANVAS = Math.round((SIZE + MARGIN * 2) * RESOLUTION);
const lerp = (a, b, k) => a + (b - a) * k;

function poseAt(time) {
  const next = Math.max(1, KEYS.findIndex(({ t }) => t >= Math.min(time, DURATION)));
  const from = KEYS[next - 1];
  const to = KEYS[next];
  const raw = (Math.min(time, DURATION) - from.t) / (to.t - from.t);
  const k = EASE[to.ease]?.(raw) ?? raw;
  const point = (key) => [lerp(from[key][0], to[key][0], k), lerp(from[key][1], to[key][1], k)];
  return { e: point('e'), w: point('w'), a: lerp(from.a, to.a, k), f: lerp(from.f, to.f, k), s: lerp(from.s, to.s, k) };
}

// 어깨에서 손목까지 휘는 선을 따라 팔 그림을 얇게 잘라 붙인다.
function drawArm(ctx, image, { e, w, s }) {
  const slices = 44;
  const at = (k) => [0, 1].map((i) => (1 - k) ** 2 * SHOULDER[i] + 2 * k * (1 - k) * e[i] + k * k * w[i]);
  const first = at(0.02);
  const heading = Math.atan2(first[1] - SHOULDER[1], first[0] - SHOULDER[0]);
  const dome = 34;
  for (let i = -8; i <= slices; i += 1) {
    const k = Math.max(0, i / slices);
    const [x, y] = i < 0
      ? [SHOULDER[0] + Math.cos(heading) * dome * (i / 8), SHOULDER[1] + Math.sin(heading) * dome * (i / 8)] : at(k);
    const ahead = at(Math.min(1, k + 0.02));
    const behind = at(Math.max(0, k - 0.02));
    const angle = i < 0 ? heading : Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]);
    const row = i < 0 ? 394 + (i + 8) * 4.25 : 428 + k * 72;
    const step = i < 0 ? 6 : Math.hypot(ahead[0] - behind[0], ahead[1] - behind[1]) / 0.04 / slices;
    // 손목 끝은 둥글게 좁혀서 발 밖으로 모서리가 나오지 않게 한다.
    const wrist = 1 - 0.6 * Math.max(0, (k - 0.72) / 0.28) ** 2;
    const width = lerp(1, lerp(1, s, 0.72), k * k) * (s > 1.1 ? wrist : 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle - Math.PI / 2);
    ctx.drawImage(image, lerp(414, 428, (row - 394) / 106), row, 104, 5, -52 * width, -step, 104 * width, step * 2 + 13);
    ctx.restore();
  }
}

// 발가락 [x, y, 기울기]. 발목이 (0, 0)이고 발끝이 아래쪽이다.
const TOES = [[-29, 25, 0.3], [-10.5, 34, 0.1], [10.5, 34, -0.1], [29, 25, -0.3]];

function oval(ctx, x, y, rx, ry, tilt = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
}

function shaded(ctx, x, y, radius, inner, outer) {
  const shade = ctx.createRadialGradient(x, y, 0, x, y, radius);
  shade.addColorStop(0, inner);
  shade.addColorStop(0.55, inner);
  shade.addColorStop(1, outer);
  return shade;
}

function drawClaw(ctx, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.moveTo(-3.4, 8);
  ctx.quadraticCurveTo(-3.6, 17, 1.6, 25);
  ctx.quadraticCurveTo(4.2, 17, 3.4, 8);
  ctx.closePath();
  ctx.fillStyle = '#fff8ea';
  ctx.strokeStyle = '#8b4b32';
  ctx.lineWidth = 0.9;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPaw(ctx, image, { w, a, f, s }) {
  const palm = f < 0;
  ctx.save();
  ctx.translate(...w);
  ctx.rotate(a * Math.PI / 180);
  ctx.scale(s, s * Math.max(0.5, Math.abs(f)) * (palm ? -1 : 1));
  // 발을 내려놓으면 발톱을 집어넣는다.
  const out = Math.min(1, Math.max(0, (s - 1) * 12));
  if (out > 0) TOES.forEach(([x, y, tilt]) => drawClaw(ctx, x, y - 12 * (1 - out), tilt));
  if (!palm) {
    oval(ctx, 1, 18, 43, 29);
    ctx.clip();
    ctx.drawImage(image, 430, 486, 110, 59, -54, -14, 110, 59);
    ctx.restore();
    return;
  }
  // 그림에는 발바닥이 없어서 같은 털색으로 그린다.
  ctx.fillStyle = shaded(ctx, 0, 12, 42, '#f3d0ab', '#dca67c');
  oval(ctx, 0, 9, 38, 27);
  ctx.fill();
  TOES.forEach(([x, y, tilt]) => {
    ctx.fillStyle = shaded(ctx, x, y + 2, 16, '#f8dcbd', '#dfab82');
    oval(ctx, x, y, 12.5, 15, tilt);
    ctx.fill();
  });
  ctx.fillStyle = shaded(ctx, 0, 12, 36, '#f3d0ab', '#f3d0ab00');
  oval(ctx, 0, 10, 33, 20);
  ctx.fill();
  TOES.forEach(([x, y, tilt]) => {
    ctx.fillStyle = shaded(ctx, x - 1, y + 4, 9, '#f9b3ad', '#e58d88');
    oval(ctx, x, y + 2, 6, 7.6, tilt);
    ctx.fill();
  });
  // 가운데 큰 발바닥은 한 덩어리로 이어지게 한 번에 칠한다.
  ctx.fillStyle = shaded(ctx, 0, 11, 20, '#f9b3ad', '#e58d88');
  ctx.beginPath();
  ctx.moveTo(0, 21);
  ctx.bezierCurveTo(10, 21, 18, 10, 17.5, 3);
  ctx.bezierCurveTo(17, -4, 8, -4, 0, -1);
  ctx.bezierCurveTo(-8, -4, -17, -4, -17.5, 3);
  ctx.bezierCurveTo(-18, 10, -10, 21, 0, 21);
  ctx.fill();
  ctx.restore();
}

export function drawPunch(ctx, image, time) {
  // 빠르게 내지를 때만 지나온 자리를 옅게 남긴다.
  const now = poseAt(time);
  const before = poseAt(Math.max(0, time - 22));
  const speed = Math.hypot(now.w[0] - before.w[0], now.w[1] - before.w[1]);
  if (speed > 26) {
    [34, 17].forEach((lag, i) => {
      ctx.globalAlpha = 0.14 + i * 0.12;
      drawPaw(ctx, image, poseAt(Math.max(0, time - lag)));
    });
    ctx.globalAlpha = 1;
  }
  drawArm(ctx, image, now);
  drawPaw(ctx, image, now);
}

export function ScratchPaw() {
  const canvas = useRef(null);
  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    const image = new Image();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame;
    let startedAt;
    // 이미지를 매번 풀지 않도록 한 번만 캔버스에 옮겨 둔다.
    const sprite = document.createElement('canvas');
    sprite.width = SIZE;
    sprite.height = SIZE;
    function draw(now) {
      startedAt ??= now;
      const time = still ? DURATION : now - startedAt;
      ctx.clearRect(0, 0, CANVAS, CANVAS);
      ctx.save();
      ctx.scale(RESOLUTION, RESOLUTION);
      ctx.translate(MARGIN, MARGIN);
      drawPunch(ctx, sprite, time);
      ctx.restore();
      if (time < DURATION) frame = requestAnimationFrame(draw);
    }
    image.src = pawImage;
    image.decode().then(() => { sprite.getContext('2d').drawImage(image, 0, 0); frame = requestAnimationFrame(draw); }, () => {});
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={canvas} className="cat-paw" width={CANVAS} height={CANVAS} />;
}

const GASHES = [[0, 12], [14, 4], [28, 2], [42, 8]];
const gash = (x, y) => `M${80 + x} ${y} Q${70.7 + x} ${47 + y} ${38 + x} ${84 + y / 2} Q${64.9 + x} ${43.5 + y} ${80 + x} ${y}Z`;
// 할퀸 자국에서 튄 방울 [x, y, 반지름]
const DROPS = [[58, 30, 1.3], [66, 20, 0.7], [112, 24, 1], [118, 40, 1.5], [103, 62, 0.9], [88, 78, 1.4], [49, 62, 1], [44, 48, 0.6], [74, 88, 0.8], [108, 74, 0.6], [124, 30, 0.6], [54, 76, 0.7]];
// 흘러내리는 줄기 [상처 번호, 상처 위 위치(0~1), 길이, 굵기]. 상처 가운데 선에서 시작한다.
const DRIPS = [[0, 0.5, 13, 1.1], [1, 0.36, 20, 1.3], [1, 0.66, 9, 0.9], [2, 0.52, 17, 1.2], [3, 0.4, 14, 1]].map(([index, k, length, width]) => {
  const [x, y] = GASHES[index];
  const along = (start, bend, end) => (1 - k) ** 2 * start + 2 * k * (1 - k) * bend + k * k * end;
  return [along(80, 67.8, 38) + x, along(y, 45.2 + y, 84 + y / 2), length, width];
});

export function ScratchMarks() {
  return (
    <>
      <span className="scratch-flash" aria-hidden="true" />
      <svg className="scratch-marks" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="scratch-blood" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d6202b" /><stop offset=".5" stopColor="#a80d1a" /><stop offset="1" stopColor="#c81824" />
          </linearGradient>
        </defs>
        {DRIPS.map(([x, y, length, width], i) => (
          <path key={x} className="scratch-drip" style={{ animationDelay: `${1_120 + i * 70}ms` }}
            d={`M${x - width / 2} ${y} L${x - width * 0.4} ${y + length - width} a${width * 0.75} ${width * 0.9} 0 1 0 ${width * 0.8} 0 L${x + width / 2} ${y}Z`} />
        ))}
        {GASHES.map(([x, y], i) => (
          <path key={x} className="scratch-gash" d={gash(x, y)} style={{ animationDelay: `${1_000 + i * 14}ms` }} />
        ))}
        {DROPS.map(([x, y, r], i) => (
          <circle key={`${x}-${y}`} className="scratch-drop" cx={x} cy={y} r={r} style={{ animationDelay: `${1_030 + (i % 5) * 18}ms` }} />
        ))}
      </svg>
    </>
  );
}
