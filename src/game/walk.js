const FRAME_COUNT = 4;
const TURN_MS = 150;
const STROLL_POSES = ['rump', 'loaf', 'sit', 'lie'];

export class CatWalk {
  constructor() {
    this.distance = 0;
    this.range = 0;
    this.phase = 0;
    this.offset = 0;
    this.direction = 1;
    this.angle = 0;
    this.frame = null;
  }

  advance(stage, elapsed, roomWidth, catWidth, moving) {
    const reach = Math.max(0, (roomWidth - catWidth) / 2 - 2);
    if (!moving || reach === 0) {
      // 돌아서는 도중에 멈춰도 몸은 끝까지 돌린다.
      advanceCatGait(this, 0, 0, Math.max(0, Math.min(elapsed, 100)), catWidth);
      this.offset = Math.max(-reach, Math.min(reach, this.offset));
      this.frame = null;
      return;
    }

    const time = Math.max(0, Math.min(elapsed, 100));
    const targetRange = reach * Math.min(1, 0.5 + stage * 0.1);
    // 시작과 단계 전환 때 이동 범위를 서서히 바꿔 위치가 튀지 않게 한다.
    this.range = Math.min(reach, this.range + (targetRange - this.range) * Math.min(1, time / 210));
    this.phase += time / 1_000 * Math.min(5, 1.4 + stage * 0.3);
    const nextOffset = this.range * (0.68 * Math.sin(this.phase) + 0.32 * Math.sin(2.13 * this.phase + 1.3));
    const movement = nextOffset - this.offset;
    this.offset = nextOffset;

    advanceCatGait(this, movement, Math.abs(movement), time, catWidth);
  }
}

const PACE_MS = 350;

// 걷기와 쉬기를 번갈아 한다. 한 번 쉴 때는 한 자세만 보여 산만하지 않게 한다.
export class Stroll {
  constructor(now, random = Math.random) {
    this.random = random;
    this.resting = false;
    this.pace = 1;
    this.poseIndex = 0;
    this.until = now + 2_500;
  }

  get pose() {
    return STROLL_POSES[this.poseIndex];
  }

  // stay는 신호가 뜬 동안처럼 쉬던 고양이가 일어나면 안 될 때 참이다.
  advance(now, elapsed, stay) {
    if (now >= this.until && !(this.resting && stay)) {
      this.resting = !this.resting;
      if (this.resting) {
        this.until = now + 5_000 + this.random() * 2_000;
      } else {
        this.until = now + 2_500 + this.random() * 1_500;
        // 걷는 동안 다음 자세로 바꿔 두어 멈출 때 자세가 겹쳐 보이지 않는다.
        this.poseIndex = (this.poseIndex + 1) % STROLL_POSES.length;
      }
    }
    const step = Math.max(0, Math.min(elapsed, 100)) / PACE_MS;
    this.pace = Math.max(0, Math.min(1, this.pace + (this.resting ? -step : step)));
  }
}

export function advanceCatGait(gait, horizontal, distance, time, catWidth) {
  if (Math.abs(horizontal) > 0.04) gait.direction = Math.sign(horizontal);
  const remainingAngle = (gait.direction === 1 ? 0 : 180) - gait.angle;
  gait.angle += Math.sign(remainingAngle) * Math.min(Math.abs(remainingAngle), 180 * time / TURN_MS);

  const stride = Math.max(25, catWidth * 0.2);
  gait.distance = (gait.distance + distance) % stride;
  gait.frame = Math.floor(gait.distance / stride * FRAME_COUNT);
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
