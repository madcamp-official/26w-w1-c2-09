export const LULLABY_MS = 40_000;
const MIN_SPEED = 0.17;
const MAX_SPEED = 1.25;

export class Lullaby {
  constructor(startedAt) {
    this.startedAt = startedAt;
    this.relax = 0;
    this.best = 0;
    this.lastMove = startedAt;
    this.rushUntil = startedAt;
    this.result = null;
  }

  stroke(dx, dy, ms, now) {
    if (this.result || now - this.startedAt >= LULLABY_MS || ms <= 0) return;
    const speed = Math.hypot(dx, dy) * 1_000 / ms;
    if (speed > MAX_SPEED) {
      this.relax = Math.max(0, this.relax - Math.min(14, speed * 2));
      this.rushUntil = now + 650;
    } else if (speed >= MIN_SPEED && Math.abs(dx) >= Math.abs(dy) * 0.8) {
      this.relax = Math.min(100, this.relax + Math.abs(dx) * 39);
      this.best = Math.max(this.relax, this.best);
    }
    this.lastMove = now;
  }

  snapshot(now, dt) {
    const elapsed = Math.min(LULLABY_MS, now - this.startedAt);
    if (!this.result) {
      if (this.relax >= 99.999 || elapsed >= LULLABY_MS) {
        this.result = { reason: this.relax >= 99.999 ? 'asleep' : 'nap-time', score: Math.round(this.best), elapsed };
      } else if (now - this.lastMove > 1_600) {
        this.relax = Math.max(0, this.relax - Math.min(dt, 100) * 0.0018);
      }
    }
    return { rest: Math.round(this.relax), fast: now < this.rushUntil, seconds: Math.ceil((LULLABY_MS - elapsed) / 1_000),
      result: this.result };
  }
}
