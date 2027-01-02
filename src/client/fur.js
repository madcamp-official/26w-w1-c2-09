// 쓰다듬은 자리에만 털 가닥을 세워 그린다. 좌표와 길이는 고양이 그림 한 변을 1로 본 비율이다.
const SPACING = 0.0078;
const LENGTH = 0.04;
const WIDTH = 0.0042;
const BRUSH = 0.2;
const SAMPLE = 112;
const FACE = 0.085;
// 덜 감쇠한 스프링이라 손이 지나가면 털이 한두 번 출렁이고 제자리로 눕는다.
const STIFFNESS = 60;
const DAMPING = 6;
const GRIP = 420;
const SETTLE_SECONDS = 1;
const MAX_BEND = 1.7;
const { min, max, hypot, exp, floor, round } = Math;

// 그림의 색과 투명도를 한 번만 읽어 두고 가닥 색을 고를 때 쓴다.
function readPixels(source) {
  const picture = { pixels: null };
  const image = Object.assign(new Image(), { src: source });
  image.decode().then(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SAMPLE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, SAMPLE, SAMPLE);
    picture.pixels = ctx.getImageData(0, 0, SAMPLE, SAMPLE).data;
  }).catch(() => {});
  return picture;
}

function plant() {
  const strands = [];
  for (let row = 0; row < 1 / SPACING; row += 1) {
    for (let column = 0; column < 1 / SPACING; column += 1) {
      const x = (column + Math.random()) * SPACING;
      const y = (row + Math.random()) * SPACING;
      if (x >= 1 || y >= 1) continue;
      // 털은 등에서 꼬리와 배 쪽으로 눕는다.
      // 이웃한 털끼리는 비슷하게 누워 작은 뭉치로 갈라져 보인다.
      const clump = Math.sin(x * 61 + Math.sin(y * 47) * 2) * Math.cos(y * 53 + Math.sin(x * 39) * 2);
      const lie = 2.15 + clump * 0.32 + (Math.random() - 0.5) * 0.3;
      strands.push({
        x, y, pixel: (floor(y * SAMPLE) * SAMPLE + floor(x * SAMPLE)) * 4,
        lieX: Math.cos(lie), lieY: Math.sin(lie), length: 0.7 + Math.random() * 0.6, tone: 0.94 + clump * 0.04 + Math.random() * 0.1,
        bendX: 0, bendY: 0, speedX: 0, speedY: 0, lift: 0, rank: Math.random(),
      });
    }
  }
  return strands;
}

export class Fur {
  constructor(sources) {
    this.pictures = new Map(sources.map((source) => [source, readPixels(source)]));
    this.strands = plant();
    this.hand = null;
    this.stroke = { x: 0, y: 0 };
    this.drawn = false;
  }

  // 손이 털을 쓸고 가는 방향. 고양이가 손 밑에서 움직여도 쓸린 것으로 본다.
  follow(hand, seconds) {
    const before = this.hand;
    this.hand = hand;
    if (!hand || !before || before.mirrored !== hand.mirrored) {
      this.stroke = { x: 0, y: 0 };
      return;
    }
    const x = (hand.x - before.x) / max(seconds, 0.004);
    const y = (hand.y - before.y) / max(seconds, 0.004);
    const strength = min(1, hypot(x, y) / 0.18) / (hypot(x, y) || 1);
    const blend = 1 - exp(-seconds * 16);
    this.stroke.x += (x * strength - this.stroke.x) * blend;
    this.stroke.y += (y * strength - this.stroke.y) * blend;
  }

  // picture가 없으면 털을 모두 눕히고 지운다. deform은 그림이 휘는 만큼 털 뿌리를 옮긴다.
  draw(canvas, { now, elapsed, hand, picture, face, deform }) {
    const pixels = this.pictures.get(picture)?.pixels;
    const seconds = min(elapsed, 50) / 1_000;
    this.follow(pixels ? hand : null, seconds);
    if (!pixels || (!this.hand && !this.drawn)) {
      if (this.drawn) this.reset(canvas);
      return;
    }
    const size = max(1, round(min(720, canvas.clientWidth * min(2, devicePixelRatio))));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    this.drawn = false;
    // 작은 화면에서는 가닥이 겹쳐 구분되지 않으므로 덜 심어 휴대폰의 부담을 줄인다.
    const density = max(0.5, size / 720);
    for (const strand of this.strands) {
      if (strand.rank > density) continue;
      const near = this.hand && Math.abs(strand.x - this.hand.x) < BRUSH * 1.5 && Math.abs(strand.y - this.hand.y) < BRUSH * 1.5;
      if (!near && strand.lift === 0) continue;
      if (pixels[strand.pixel + 3] < 210 || (face && hypot(strand.x - face[0], strand.y - face[1]) < FACE)) {
        strand.lift = 0;
        continue;
      }
      const [x, y] = deform ? deform(strand.x, strand.y) : [strand.x, strand.y];
      this.bend(strand, x, y, seconds);
      if (strand.lift === 0) continue;
      this.drawn = true;
      paint(ctx, strand, x * size, y * size, size, pixels, now);
    }
  }

  bend(strand, x, y, seconds) {
    let touch = 0;
    let pullX = 0;
    let pullY = 0;
    if (this.hand) {
      const dx = x - this.hand.x;
      const dy = y - this.hand.y;
      const distance = hypot(dx, dy) / BRUSH;
      if (distance < 1) {
        touch = (1 - distance * distance) ** 2;
        // 손에 눌린 털은 쓸리는 쪽으로 눕고, 손 둘레로도 조금 갈라진다.
        pullX = this.stroke.x * 1.5 + dx / BRUSH * 0.35;
        pullY = this.stroke.y * 1.5 + dy / BRUSH * 0.35;
      }
    }
    strand.lift += (1 - strand.lift) * min(1, touch * seconds * 16);
    strand.lift *= exp(-seconds * (1 - touch) / SETTLE_SECONDS);
    if (strand.lift < 0.03 && touch < 0.05) {
      strand.lift = strand.bendX = strand.bendY = strand.speedX = strand.speedY = 0;
      return;
    }
    const steps = Math.ceil(seconds / 0.01);
    const slice = seconds / steps;
    const damping = DAMPING + touch * 26;
    for (let step = 0; step < steps; step += 1) {
      strand.speedX += ((pullX - strand.bendX) * GRIP * touch - strand.bendX * STIFFNESS - strand.speedX * damping) * slice;
      strand.speedY += ((pullY - strand.bendY) * GRIP * touch - strand.bendY * STIFFNESS - strand.speedY * damping) * slice;
      strand.bendX += strand.speedX * slice;
      strand.bendY += strand.speedY * slice;
    }
    const bend = hypot(strand.bendX, strand.bendY);
    if (bend > MAX_BEND) {
      strand.bendX *= MAX_BEND / bend;
      strand.bendY *= MAX_BEND / bend;
    }
  }

  reset(canvas) {
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    for (const strand of this.strands) strand.lift = strand.bendX = strand.bendY = strand.speedX = strand.speedY = 0;
    this.drawn = false;
  }
}

// 뿌리는 굵고 끝은 뾰족한 가닥 하나를 그린다.
function paint(ctx, strand, x, y, size, pixels, now) {
  const sway = Math.sin(now / 260 + strand.x * 21 + strand.y * 13) * 0.07;
  let dirX = strand.lieX + strand.bendX + sway;
  let dirY = strand.lieY + strand.bendY;
  const reach = hypot(dirX, dirY) || 1;
  dirX /= reach;
  dirY /= reach;
  const rise = min(1, strand.lift * 1.7);
  const length = LENGTH * size * strand.length * (0.35 + 0.65 * rise) * min(1.15, 0.55 + reach * 0.45);
  const half = WIDTH * size / 2;
  const tipX = x + dirX * length;
  const tipY = y + dirY * length;
  // 뿌리는 원래 누운 쪽으로 나왔다가 끝으로 갈수록 쓸린 쪽으로 휜다.
  const midX = x + (strand.lieX * 0.4 + dirX * 0.6) * length * 0.5;
  const midY = y + (strand.lieY * 0.4 + dirY * 0.6) * length * 0.5;
  // 빛은 왼쪽 위에서 온다. 결을 거슬러 선 털과 누운 털의 밝기가 달라 쓸린 자국이 보인다.
  const light = strand.tone * (1 - 0.16 * (dirX * 0.45 + dirY * 0.9) * rise + 0.06 * rise);
  const color = (index) => min(255, round(pixels[strand.pixel + index] * light));
  ctx.globalAlpha = rise * 0.85;
  ctx.fillStyle = `rgb(${color(0)},${color(1)},${color(2)})`;
  ctx.beginPath();
  ctx.moveTo(x - dirY * half, y + dirX * half);
  ctx.quadraticCurveTo(midX - dirY * half * 0.8, midY + dirX * half * 0.8, tipX, tipY);
  ctx.quadraticCurveTo(midX + dirY * half * 0.8, midY - dirX * half * 0.8, x + dirY * half, y - dirX * half);
  ctx.fill();
}
