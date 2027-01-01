// 모든 시간은 플레이 화면의 단조 증가 시계(performance.now)를 사용한다.
export const MIN_PET_MS = 1_000;
export const TURN_HOLD_MS = 660;
const NEAR_MISS_TIERS = [
  { maxMs: 100, points: 40 },
  { maxMs: 200, points: 30 },
  { maxMs: 300, points: 20 },
];
export const MAX_NEAR_MISS_BONUS = NEAR_MISS_TIERS[0].points;

// 짜증 신호부터 돌아보기까지는 1초에서 시작해 단계마다 직전 단계의 90%가 된다.
// 모드의 signals.warningScale이 있으면 여기에 곱한다.
export function warningFor(stage) {
  return 1_000 * 0.9 ** (stage - 1);
}

export function difficultyFor(stage) {
  const warning = warningFor(stage);
  if (stage <= 2) return { min: 3_000, max: 6_000, warning };
  if (stage <= 4) return { min: 2_000, max: 6_000, warning };
  if (stage <= 6) return { min: 2_000, max: 5_000, warning };
  return { min: 1_000, max: 5_000, warning };
}

export class PetGame {
  constructor(random = Math.random, { lives = 1, signals = {}, combo = false } = {}) {
    this.random = random;
    this.lives = lives;
    this.signals = signals;
    this.comboEnabled = combo;
    this.combo = 0;
    this.stage = 1;
    this.banked = 0;
    this.attempt = null;
    this.transition = null;
    this.result = null;
    this.nearMissBonus = 0;
  }

  press(now) {
    this.advance(now);
    if (this.result || this.transition) return false;

    if (!this.attempt) {
      this.nearMissBonus = 0;
      const { min, max, warning: standardWarning } = difficultyFor(this.stage);
      const { fakeFrom = 3, fakeChance = 0.68, warningScale = 1 } = this.signals;
      const warning = standardWarning * warningScale;
      const delay = min + Math.floor(this.random() * (max - min + 1));
      const signalAt = now + delay;
      const fakeAt = this.stage >= fakeFrom && this.random() < fakeChance
        ? now + Math.floor(450 + this.random() * (delay - 850))
        : Infinity;

      this.attempt = {
        signalAt,
        turnAt: signalAt + warning,
        fakeLength: warning,
        fakeAt,
        heldSince: null,
        lastReleasedAt: null,
        normalMs: 0,
        warningMs: 0,
      };
    }

    if (this.attempt.heldSince !== null) return false;
    this.attempt.heldSince = now;
    return true;
  }

  release(now) {
    this.advance(now);
    const attempt = this.attempt;
    if (!attempt || attempt.heldSince === null) return;
    const { normalMs, warningMs } = this.totals(now);
    attempt.normalMs = normalMs;
    attempt.warningMs = warningMs;
    attempt.heldSince = null;
    attempt.lastReleasedAt = now;
  }

  totals(now) {
    if (!this.attempt) return { normalMs: 0, warningMs: 0, heldMs: 0, score: 0 };

    const { normalMs, warningMs, signalAt, turnAt, heldSince } = this.attempt;
    const at = Math.min(now, turnAt);
    const normal = normalMs + (heldSince === null
      ? 0
      : Math.max(0, Math.min(at, signalAt) - heldSince));
    const warning = warningMs + (heldSince === null
      ? 0
      : Math.max(0, at - Math.max(signalAt, heldSince)));

    return {
      normalMs: normal,
      warningMs: warning,
      heldMs: normal + warning,
      score: Math.floor(normal / 100) + 2 * Math.floor(warning / 100),
    };
  }

  advance(now) {
    if (this.transition && now >= this.transition.until) this.transition = null;
    if (!this.attempt || now < this.attempt.turnAt || this.result) return;

    const { turnAt, heldSince, lastReleasedAt } = this.attempt;
    const { score, heldMs } = this.totals(turnAt);
    this.attempt = null;

    if (heldSince !== null) {
      if (this.lives <= 1) {
        this.result = { score: this.banked + score, stage: this.stage };
      } else {
        this.lives -= 1;
        this.banked += score;
        this.nearMissBonus = 0;
        if (now < turnAt + TURN_HOLD_MS) this.transition = { kind: 'recover', until: turnAt + TURN_HOLD_MS };
      }
      return;
    }

    const cleared = heldMs >= MIN_PET_MS;
    if (cleared) {
      const timeLeft = turnAt - lastReleasedAt;
      this.nearMissBonus = NEAR_MISS_TIERS.find(({ maxMs }) => timeLeft > 0 && timeLeft <= maxMs)?.points ?? 0;
      if (this.comboEnabled) {
        this.combo = this.nearMissBonus ? this.combo + 1 : 0;
        this.nearMissBonus *= Math.min(4, Math.max(1, this.combo));
      }
      this.banked += score + this.nearMissBonus;
      this.stage += 1;
    }

    if (now < turnAt + TURN_HOLD_MS) {
      this.transition = { kind: cleared ? 'clear' : 'retry', until: turnAt + TURN_HOLD_MS };
    }
  }

  snapshot(now) {
    this.advance(now);

    if (this.result) {
      return { phase: 'caught', holding: false, score: this.result.score, stage: this.stage,
        started: true, reachedMinimum: true, result: this.result };
    }

    const attempt = this.attempt;
    const { score, heldMs } = this.totals(now);
    const holding = attempt?.heldSince != null;
    let phase = holding ? 'petting' : 'idle';

    if (this.transition) phase = this.transition.kind;
    else if (attempt && now >= attempt.signalAt) phase = 'warning';
    else if (attempt && now >= attempt.fakeAt && now < attempt.fakeAt + attempt.fakeLength) phase = 'fake';

    return {
      phase,
      holding,
      stage: this.stage,
      score: this.banked + score,
      nearMissBonus: this.nearMissBonus,
      started: Boolean(attempt || this.transition),
      reachedMinimum: heldMs >= MIN_PET_MS,
      result: null,
    };
  }
}
