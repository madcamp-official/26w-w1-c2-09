export const CHURU_POINTS = 25;
export const CHURU_HEIGHT = 0.18;
export const CHURU_FLOOR = 0.90;
export const CHURU_START_MS = 1_500;
export const CHURU_FALL_MS = 2_400;
export const CHURU_NEXT_MS = 550;

const PACKET_ASPECT = 48 / 245;
const LANES = [0.22, 0.77, 0.51, 0.32, 0.72];

export class ChuruGame {
  constructor(now) {
    this.dropAt = now + CHURU_START_MS;
    this.caught = 0;
    this.bonus = null;
    this.bonusUntil = 0;
    this.result = null;
  }

  snapshot(now, cursor, width, height) {
    const progress = (now - this.dropAt) / CHURU_FALL_MS;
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
      } else if (cursor && width > 0 && height > 0) {
        const halfWidth = CHURU_HEIGHT * height * PACKET_ASPECT / 2;
        const touches = Math.abs(cursor.x - packet.x) * width <= halfWidth + 9
          && Math.abs(cursor.y - packet.y) * height <= CHURU_HEIGHT * height / 2 + 5;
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
