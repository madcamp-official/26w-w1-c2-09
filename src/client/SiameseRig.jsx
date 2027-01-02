import { useEffect, useRef, useState } from 'react';

const SIZE = 512;
const COLUMNS = 32;
const ROWS = 32;
const { PI, sin, max, min, round } = Math;
const radians = PI / 180;

// 앉은 그림 한 장을 격자에 입히고 머리, 귀, 몸통, 꼬리를 따로 움직인다. 좌표는 512 크기의 그림 기준이다.
const VERTEX = `
attribute vec2 point;
uniform vec4 head;   // 기울기, 가로 이동, 세로 이동, 가로 폭
uniform vec4 body;   // 웅크림, 숨, 꼬리 끝, 귀 젖힘
varying vec2 uv;
vec2 spin(vec2 p, vec2 pivot, float angle) {
  float c = cos(angle), s = sin(angle);
  p -= pivot;
  return pivot + vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
void main() {
  uv = point / ${SIZE}.0;
  vec2 p = point;
  float skull = 1.0 - smoothstep(178.0, 238.0, point.y);

  float left = (1.0 - smoothstep(58.0, 128.0, point.y)) * (1.0 - smoothstep(245.0, 275.0, point.x));
  float right = (1.0 - smoothstep(38.0, 128.0, point.y)) * smoothstep(262.0, 300.0, point.x);
  p = spin(p, vec2(238.0, 118.0), -body.w * left);
  p = spin(p, vec2(318.0, 122.0), body.w * 0.9 * right);

  p.x = mix(p.x, 292.0 + (p.x - 292.0) * head.w, skull);
  p = spin(p, vec2(284.0, 212.0), head.x * skull);
  p += head.yz * skull;

  // 발과 꼬리는 바닥에 두고 그 위의 몸통만 낮춘다. 머리는 찌그러뜨리지 않고 통째로 내린다.
  p.y += (body.x - body.y) * (405.0 - clamp(point.y, 205.0, 405.0));
  float belly = smoothstep(200.0, 320.0, point.y) * (1.0 - smoothstep(385.0, 430.0, point.y)) * smoothstep(95.0, 150.0, point.x);
  p.x += (point.x - 235.0) * (body.x * 0.34 + body.y * 0.5) * belly;

  float tip = smoothstep(120.0, 232.0, point.x) * (1.0 - smoothstep(244.0, 272.0, point.x)) * smoothstep(392.0, 436.0, point.y);
  p += vec2(-0.35, -1.0) * body.z * tip;

  gl_Position = vec4(p.x / ${SIZE / 2}.0 - 1.0, 1.0 - p.y / ${SIZE / 2}.0, 0.0, 1.0);
}`;

// VERTEX의 움직임을 뒷모습 기준으로 똑같이 계산한다. 털 뿌리를 몸에 붙여 둘 때 쓰며, VERTEX를 고치면 여기도 고친다.
const smooth = (from, to, value) => { const k = min(1, max(0, (value - from) / (to - from))); return k * k * (3 - 2 * k); };
function spin([x, y], pivotX, pivotY, angle) {
  const [c, s] = [Math.cos(angle), sin(angle)];
  return [pivotX + c * (x - pivotX) - s * (y - pivotY), pivotY + s * (x - pivotX) + c * (y - pivotY)];
}
export function deformRig(motion, u, v) {
  const [x, y] = [u * SIZE, v * SIZE];
  const skull = 1 - smooth(178, 238, y);
  const left = (1 - smooth(58, 128, y)) * (1 - smooth(245, 275, x));
  const right = (1 - smooth(38, 128, y)) * smooth(262, 300, x);
  let p = spin([x, y], 238, 118, -motion.ears * left);
  p = spin(p, 318, 122, motion.ears * 0.9 * right);
  p[0] += (292 + (p[0] - 292) * motion.width - p[0]) * skull;
  p = spin(p, 284, 212, motion.tilt * radians * skull);
  p[0] += motion.x * skull;
  p[1] += motion.y * skull + (motion.crouch - motion.breath) * (405 - min(405, max(205, y)));
  const belly = smooth(200, 320, y) * (1 - smooth(385, 430, y)) * smooth(95, 150, x);
  p[0] += (x - 235) * (motion.crouch * 0.34 + motion.breath * 0.5) * belly;
  const tip = smooth(120, 232, x) * (1 - smooth(244, 272, x)) * smooth(392, 436, y);
  return [(p[0] - 0.35 * motion.tail * tip) / SIZE, (p[1] - motion.tail * tip) / SIZE];
}

const FRAGMENT = `
precision mediump float;
uniform sampler2D picture;
varying vec2 uv;
void main() { gl_FragColor = texture2D(picture, uv); }`;

// 자세마다 몸을 얼마나 웅크리고 머리와 귀를 어디에 둘지 정한다.
const POSES = {
  sit: { tilt: 0, x: 0, y: 0, crouch: 0, ears: 0 },
  rump: { tilt: 15, x: 10, y: 14, crouch: 0.16, ears: 0.1 },
  loaf: { tilt: 3, x: -4, y: 6, crouch: 0.36, ears: 0.06 },
  lie: { tilt: 14, x: 8, y: 22, crouch: 0.43, ears: 0.24 },
  petting: { tilt: -5, x: -4, y: 10, crouch: 0.13, ears: 0.34 },
  warning: { tilt: 4, x: 0, y: 3, crouch: 0.07, ears: 0.62 },
  turn: { tilt: 0, x: 0, y: 0, crouch: 0, ears: 0 },
};
const PARTS = Object.keys(POSES.sit);
const TURN_MS = 190;

// 자세 위에 얹는 숨쉬기, 골골대기, 꼬리 치기 같은 잔동작
export function liveliness(pose, seconds) {
  const slow = sin(seconds * 2.1);
  const motion = { tilt: slow * 0.9, x: 0, y: 0, breath: 0.012 + 0.012 * slow, tail: 3 + 3 * sin(seconds * 1.7), ears: 0 };
  // 쉬는 동안 몇 초에 한 번 귀를 쫑긋한다.
  const beat = seconds % 4.3;
  if (pose !== 'petting' && pose !== 'warning' && beat < 0.3) motion.ears = 0.16 * sin(beat / 0.3 * PI);
  if (pose === 'petting') {
    motion.tilt = 6 * sin(seconds * 5.2);
    motion.x = 5 * sin(seconds * 5.2 + 0.5);
    motion.y = 3 * sin(seconds * 10.4);
    motion.breath = 0.014 + 0.014 * sin(seconds * 5.2);
  }
  if (pose === 'warning') {
    motion.tilt = 1.1 * sin(seconds * 17);
    motion.tail = 6 + 6 * sin(seconds * 15);
    motion.ears = 0.05 * sin(seconds * 17);
  }
  return motion;
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

function grid() {
  const points = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const [x0, x1] = [column, column + 1].map((value) => value * SIZE / COLUMNS);
      const [y0, y1] = [row, row + 1].map((value) => value * SIZE / ROWS);
      points.push(x0, y0, x1, y0, x0, y1, x0, y1, x1, y0, x1, y1);
    }
  }
  return new Float32Array(points);
}

export function createRig(canvas, images) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, grid(), gl.STATIC_DRAW);
  const point = gl.getAttribLocation(program, 'point');
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);

  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const textures = images.map((image) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const head = gl.getUniformLocation(program, 'head');
  const body = gl.getUniformLocation(program, 'body');

  return {
    draw(facing, { tilt, x, y, crouch, ears, breath, tail, width }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, textures[facing ? 1 : 0]);
      gl.uniform4f(head, tilt * radians, x, y, width);
      // 돌아본 그림은 귀 위치가 달라 귀를 움직이지 않는다.
      gl.uniform4f(body, crouch, breath, tail, facing ? 0 : ears);
      gl.drawArrays(gl.TRIANGLES, 0, COLUMNS * ROWS * 6);
    },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

// 샴고양이의 걷기를 뺀 모든 자세. 그림을 갈아 끼우지 않고 한 몸이 이어서 움직인다.
export function SiameseRig({ character, pose, motion }) {
  const host = useRef(null);
  const latest = useRef(pose);
  latest.current = pose;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const images = [character.idle, character.turn].map((source) => Object.assign(new Image(), { src: source }));
    let active = true;
    let frame;
    let rig;

    function start() {
      if (!active) return;
      rig = createRig(canvas, images);
      if (!rig) return;
      host.current.append(canvas);
      setReady(true);

      const now = { ...POSES[latest.current] };
      const speed = Object.fromEntries(PARTS.map((part) => [part, 0]));
      let facing = latest.current === 'turn' ? 1 : 0;
      let last = performance.now();
      let walked = false;

      function render(time) {
        frame = requestAnimationFrame(render);
        const step = min(50, time - last) / 1_000;
        last = time;
        if (host.current.closest('.cat-target--walking')) { walked = true; return; }
        // 걷다가 멈추면 살짝 웅크린 몸이 펴지며 자리를 잡는다.
        if (walked) { now.crouch = max(now.crouch, 0.24); now.y = 10; walked = false; }

        const current = latest.current;
        const goal = POSES[current];
        // 스프링으로 따라가 자세가 바뀔 때 뚝 끊기지 않는다. 놀랐을 때는 더 빠르게 반응한다.
        const stiffness = current === 'turn' || current === 'warning' ? 420 : 110;
        const damping = 2 * Math.sqrt(stiffness) * 0.72;
        for (let rest = step; rest > 0; rest -= 1 / 120) {
          const slice = min(rest, 1 / 120);
          for (const part of PARTS) {
            speed[part] += ((goal[part] - now[part]) * stiffness - speed[part] * damping) * slice;
            now[part] += speed[part] * slice;
          }
        }
        const target = current === 'turn' ? 1 : 0;
        const turning = step * 1_000 / TURN_MS;
        facing = target > facing ? min(target, facing + turning) : max(target, facing - turning);

        const size = round(min(SIZE, max(1, canvas.clientWidth * min(2, devicePixelRatio))));
        if (canvas.width !== size) canvas.width = canvas.height = size;
        const live = still ? { tilt: 0, x: 0, y: 0, breath: 0, tail: 0, ears: 0 } : liveliness(current, time / 1_000);
        const moved = {
          tilt: now.tilt + live.tilt, x: now.x + live.x, y: now.y + live.y, crouch: now.crouch, ears: now.ears + live.ears,
          breath: live.breath, tail: live.tail,
          // 고개를 돌리는 중간에는 머리 폭을 좁혀 뒷모습에서 얼굴로 넘어간다.
          width: 1 - 0.28 * sin(facing * PI),
        };
        rig.draw(facing >= 0.5, moved);
        if (motion) motion.current = moved;
      }
      frame = requestAnimationFrame(render);
    }

    Promise.all(images.map((image) => image.decode())).then(start).catch(() => {});
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      rig?.dispose();
      canvas.remove();
      setReady(false);
    };
  }, [character, motion]);

  return (
    <span className="cat-rest cat-rest--rig" ref={host}>
      {/* WebGL을 쓸 수 없으면 그림만 보여준다. */}
      {!ready && <img src={pose === 'turn' ? character.turn : character.idle} alt="" draggable="false" />}
    </span>
  );
}
