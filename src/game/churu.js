import { advanceCatGait } from './walk.js';

export const CHURU_POINTS = 25;
export const CHURU_HEIGHT = 0.24;
export const CHURU_MIN_HEIGHT = 72;
export const CHURU_FLOOR = 0.90;
export const CHURU_START_MS = 1_500;
export const CHURU_FALL_MS = 2_400;
export const CHURU_MIN_FALL_MS = 950;
export const CHURU_NEXT_MS = 550;

export const PACKET_ASPECT = 48 / 245;
const LANES = [0.22, 0.77, 0.51, 0.32, 0.72];

export function churuFallTime(caught) {
  return Math.max(CHURU_MIN_FALL_MS, Math.round(CHURU_FALL_MS * 0.92 ** caught));
}

export class ChuruGame {
  constructor() {
    // 츄르 이미지가 준비되어 start가 불리기 전에는 떨어뜨리지 않는다.
    this.dropAt = Infinity;
    this.caught = 0;
    this.bonus = null;
    this.bonusUntil = 0;
    this.result = null;
  }

  start(now) {
    if (this.dropAt === Infinity) this.dropAt = now + CHURU_START_MS;
  }

  snapshot(now, cat, width, height, catWidth) {
    const progress = (now - this.dropAt) / churuFallTime(this.caught);
    let packet = null;
    if (!this.result && progress >= 0) {
      const fall = Math.min(1, progress);
      const drift = Math.sin(Math.PI * fall) * (this.caught % 2 === 0 ? 0.04 : -0.04);
      const packetHeight = height > 0 ? Math.max(CHURU_HEIGHT, CHURU_MIN_HEIGHT / height) : CHURU_HEIGHT;
      packet = {
        x: LANES[this.caught % LANES.length] + drift,
        y: CHURU_FLOOR * fall - packetHeight / 2,
      };
      if (progress >= 1) {
        this.result = { score: this.caught * CHURU_POINTS, treats: this.caught, reason: 'churu-missed' };
      } else if (cat && width > 0 && height > 0) {
        const halfHeight = packetHeight * height / 2;
        const halfWidth = halfHeight * PACKET_ASPECT;
        const touches = Math.abs(cat.x - packet.x) * width <= halfWidth + catWidth * 0.32
          && Math.abs(cat.y - packet.y) * height <= halfHeight + catWidth * 0.26;
        if (touches) {
          this.caught += 1;
          this.bonus = packet;
          this.bonusUntil = now + 650;
          this.dropAt = now + CHURU_NEXT_MS;
          packet = null;
        }
      }
    }
    return {
      packet, bonus: now < this.bonusUntil ? this.bonus : null,
      caught: this.caught, score: this.caught * CHURU_POINTS, result: this.result,
    };
  }
}

// 드래그한 고양이가 손가락을 따라붙는 시간 상수
const DRAG_FOLLOW_MS = 30;

const clamp = (value) => Math.min(1, Math.max(0, value));

export class ChuruCat {
  constructor() {
    this.x = 0.5;
    this.y = 0.70;
    this.destination = { x: this.x, y: this.y };
    this.distance = 0;
    this.direction = 1;
    this.frame = null;
    this.angle = 0;
    // 드래그로 옮기는 중인지 나타낸다. 손을 놓아도 도착할 때까지 유지한다.
    this.following = false;
  }

  aim(x, y) {
    this.destination = { x: clamp(x), y: clamp(y) };
    this.following = false;
  }

  drag(x, y) {
    this.aim(x, y);
    this.following = true;
  }

  advance(elapsed, width, height, catWidth) {
    const dx = (this.destination.x - this.x) * width;
    const dy = (this.destination.y - this.y) * height;
    const remaining = Math.hypot(dx, dy);
    const time = Math.max(0, Math.min(elapsed, 100));
    if (!remaining || width <= 0 || height <= 0) {
      advanceCatGait(this, 0, 0, time, catWidth);
      this.frame = null;
      return;
    }

    const speed = Math.max(320, Math.min(840, width * 0.9));
    const travel = this.following && remaining > 0.5
      ? remaining * (1 - Math.exp(-time / DRAG_FOLLOW_MS))
      : Math.min(remaining, speed * time / 1_000);
    const fraction = travel / remaining;
    if (travel === remaining) {
      this.x = this.destination.x;
      this.y = this.destination.y;
    } else {
      this.x += dx * fraction / width;
      this.y += dy * fraction / height;
    }

    // Keep the four walking frames readable at the pace needed to catch falling packets.
    advanceCatGait(this, dx * fraction, Math.min(travel, time * 0.14), time, catWidth);
  }
}

export const REST_POSES = ['sit', 'rump', 'loaf', 'lie'];
export const REST_POSE_MS = 7_000;
const SETTLE_MS = 250;

// 멈춘 고양이의 자세를 고른다. 자주 바뀌면 산만하므로 한 자세를 일정 시간 유지한다.
export class CatRest {
  constructor(now) {
    this.index = 0;
    this.changedAt = now;
    this.stoppedAt = now - SETTLE_MS;
  }

  advance(now, moving) {
    if (now - this.changedAt >= REST_POSE_MS) {
      this.index = (this.index + 1) % REST_POSES.length;
      this.changedAt = now;
    }
    if (moving) this.stoppedAt = now;
    return now - this.stoppedAt >= SETTLE_MS ? REST_POSES[this.index] : null;
  }
}
