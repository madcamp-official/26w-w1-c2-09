import { advanceCatGait } from './walk.js';

export const CHURU_POINTS = 25;
export const CHURU_HEIGHT = 0.18;
export const CHURU_FLOOR = 0.90;
export const CHURU_START_MS = 1_500;
export const CHURU_FALL_MS = 2_400;
export const CHURU_MIN_FALL_MS = 950;
export const CHURU_NEXT_MS = 550;

const PACKET_ASPECT = 48 / 245;
const LANES = [0.22, 0.77, 0.51, 0.32, 0.72];

export function churuFallTime(caught) {
  return Math.max(CHURU_MIN_FALL_MS, Math.round(CHURU_FALL_MS * 0.92 ** caught));
}

export class ChuruGame {
  constructor(now) {
    this.dropAt = now + CHURU_START_MS;
    this.caught = 0;
    this.bonus = null;
    this.bonusUntil = 0;
    this.result = null;
  }

  snapshot(now, cat, width, height, catWidth) {
    const progress = (now - this.dropAt) / churuFallTime(this.caught);
    let packet = null;
    if (!this.result && progress >= 0) {
      const fall = Math.min(1, progress);
      const drift = Math.sin(Math.PI * fall) * (this.caught % 2 === 0 ? 0.04 : -0.04);
      packet = {
        x: LANES[this.caught % LANES.length] + drift,
        y: CHURU_FLOOR * fall - CHURU_HEIGHT / 2,
      };
      if (progress >= 1) {
        this.result = { score: this.caught * CHURU_POINTS, treats: this.caught, reason: 'churu-missed' };
      } else if (cat && width > 0 && height > 0) {
        const halfWidth = CHURU_HEIGHT * height * PACKET_ASPECT / 2;
        const touches = Math.abs(cat.x - packet.x) * width <= halfWidth + catWidth * 0.32
          && Math.abs(cat.y - packet.y) * height <= CHURU_HEIGHT * height / 2 + catWidth * 0.26;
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
  }

  aim(x, y) {
    this.destination = { x: clamp(x), y: clamp(y) };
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
    const travel = Math.min(remaining, speed * time / 1_000);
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
