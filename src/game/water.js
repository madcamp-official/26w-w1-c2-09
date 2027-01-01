import { advanceCatGait } from './walk.js';

export const WATER_START_MS = 1_200;
export const WATER_STAGE_MS = 10_000;
export const WATER_ZIGZAG_STAGE = 3;
// 물방울이 들어올 자리를 가장자리에 미리 보여주는 시간
export const WATER_WARN_MS = 650;

// 아래 길이와 속도는 경기장의 짧은 변에 대한 비율이라 휴대폰과 PC의 난이도가 비슷하다.
export const DROP_SIZE = 0.095;
const DROP_HIT = 0.027;
const CAT_SPEED = 0.68;
const ZIGZAG_WIDTH = 0.085;
const ZIGZAG_MS = 1_150;

export const waterScore = (elapsed) => Math.floor(elapsed / 100);
export const waterStage = (elapsed) => 1 + Math.floor(elapsed / WATER_STAGE_MS);

export function waterDifficulty(stage) {
  return {
    spawnMs: Math.max(260, 900 * 0.85 ** (stage - 1)),
    speed: Math.min(0.68, 0.34 * 1.07 ** (stage - 1)),
    zigzag: stage < WATER_ZIGZAG_STAGE ? 0 : Math.min(0.85, 0.4 + 0.15 * (stage - WATER_ZIGZAG_STAGE)),
  };
}

// -1과 1 사이를 일정한 속도로 오가는 지그재그
const zigzag = (time) => {
  const phase = (time / ZIGZAG_MS + 0.25) % 1;
  return phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// 좌표는 모두 경기장 안의 픽셀이다.
export class WaterGame {
  constructor(random = Math.random) {
    this.random = random;
    this.started = false;
    this.wait = WATER_START_MS;
    this.elapsed = 0;
    this.untilDrop = 0;
    this.drops = [];
    this.width = 0;
    this.height = 0;
    this.cat = { x: 0, y: 0, distance: 0, direction: 1, angle: 0, frame: null };
    this.result = null;
  }

  // 물방울 그림을 받은 뒤 시작해 보이지 않는 물에 맞지 않게 한다.
  start() {
    this.started = true;
  }

  resize(width, height) {
    if (width <= 0 || height <= 0 || (width === this.width && height === this.height)) return;
    const scaleX = this.width ? width / this.width : 0;
    const scaleY = this.height ? height / this.height : 0;
    this.cat.x = scaleX ? this.cat.x * scaleX : width / 2;
    this.cat.y = scaleY ? this.cat.y * scaleY : height / 2;
    for (const drop of this.drops) {
      drop.x *= scaleX;
      drop.y *= scaleY;
    }
    this.width = width;
    this.height = height;
  }

  // input은 가려는 방향이며 길이가 1보다 짧으면 그만큼 천천히 걷는다.
  advance(time, input, catWidth) {
    const elapsed = clamp(time, 0, 50);
    if (this.result || !this.width) return;
    this.moveCat(elapsed, input, catWidth);
    if (!this.started) return;
    if (this.wait > 0) {
      this.wait -= elapsed;
      return;
    }

    this.elapsed += elapsed;
    const stage = waterStage(this.elapsed);
    const difficulty = waterDifficulty(stage);
    this.untilDrop -= elapsed;
    if (this.untilDrop <= 0) {
      this.untilDrop += difficulty.spawnMs;
      this.drops.push(this.createDrop(difficulty));
    }

    const unit = Math.min(this.width, this.height);
    const margin = unit * (DROP_SIZE + ZIGZAG_WIDTH);
    for (const drop of this.drops) this.moveDrop(drop, elapsed, unit);
    this.drops = this.drops.filter(({ x, y, age, dx, dy }) => age < 0
      || !((dx > 0 && x > this.width + margin) || (dx < 0 && x < -margin)
        || (dy > 0 && y > this.height + margin) || (dy < 0 && y < -margin)));

    const reachX = catWidth * 0.27 + unit * DROP_HIT;
    const reachY = catWidth * 0.23 + unit * DROP_HIT;
    const hit = this.drops.find((drop) => drop.age >= 0
      && ((drop.headX - this.cat.x) / reachX) ** 2 + ((drop.headY - this.cat.y - catWidth * 0.07) / reachY) ** 2 <= 1);
    if (hit) {
      this.drops = this.drops.filter((drop) => drop !== hit);
      this.result = { score: waterScore(this.elapsed), stage, seconds: this.elapsed / 1_000, reason: 'water' };
    }
  }

  moveCat(elapsed, { x, y }, catWidth) {
    const { cat } = this;
    const length = Math.hypot(x, y);
    const travel = CAT_SPEED * Math.min(this.width, this.height) * elapsed / 1_000 / Math.max(1, length);
    const before = { x: cat.x, y: cat.y };
    cat.x = clamp(cat.x + x * travel, catWidth * 0.42, this.width - catWidth * 0.42);
    cat.y = clamp(cat.y + y * travel, catWidth * 0.45, this.height - catWidth * 0.45);
    const moved = Math.hypot(cat.x - before.x, cat.y - before.y);
    advanceCatGait(cat, cat.x - before.x, Math.min(moved, elapsed * 0.14), elapsed, catWidth);
    if (!length) cat.frame = null;
  }

  createDrop({ speed, zigzag: chance }) {
    const { random, width, height } = this;
    const side = Math.floor(random() * 4);
    const along = 0.06 + random() * 0.88;
    const x = [along * width, width, along * width, 0][side];
    const y = [0, along * height, height, along * height][side];
    // 절반은 고양이 쪽으로 날아와 한곳에 가만히 있을 수 없게 한다.
    const chase = random() < 0.5;
    const target = chase
      ? { x: this.cat.x + (random() - 0.5) * 0.2 * width, y: this.cat.y + (random() - 0.5) * 0.2 * height }
      : { x: (0.15 + random() * 0.7) * width, y: (0.15 + random() * 0.7) * height };
    const length = Math.hypot(target.x - x, target.y - y) || 1;
    return {
      x, y, side, speed, age: -WATER_WARN_MS,
      dx: (target.x - x) / length, dy: (target.y - y) / length,
      zigzag: random() < chance, angle: 0, headX: x, headY: y,
    };
  }

  moveDrop(drop, elapsed, unit) {
    drop.age += elapsed;
    if (drop.age < 0) return;
    const step = drop.speed * unit * elapsed / 1_000;
    drop.x += drop.dx * step;
    drop.y += drop.dy * step;
    const sway = drop.zigzag ? zigzag(drop.age) * ZIGZAG_WIDTH * unit : 0;
    const headX = drop.x - drop.dy * sway;
    const headY = drop.y + drop.dx * sway;
    if (elapsed > 0) drop.angle = Math.atan2(headY - drop.headY, headX - drop.headX);
    drop.headX = headX;
    drop.headY = headY;
  }
}
