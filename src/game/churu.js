import { advanceCatGait } from './walk.js';

export const CHURU_FLOOR = 0.90;
export const CHURU_START_MS = 1_500;
export const CHURU_FALL_MS = 2_400;
export const CHURU_MIN_FALL_MS = 950;
export const CHURU_NEXT_MS = 550;

// height는 경기장 높이에 대한 비율, minHeight는 작은 화면에서 지키는 최소 높이(px), aspect는 너비 / 높이, points는 받았을 때의 점수
export const TREATS = {
  churu: { height: 0.17, minHeight: 54, aspect: 48 / 245, points: 25 },
  fish: { height: 0.11, minHeight: 40, aspect: 1, points: 30 },
};
// 고양이가 먹으면 안 되는 것. 첫 간식 다음부터 간식 옆에서 섞여 떨어진다.
export const JUNK = [
  { icon: '🍫', name: '초콜릿' },
  { icon: '🧅', name: '양파' },
  { icon: '🍇', name: '포도' },
  { icon: '🌶️', name: '고추' },
  { icon: '🧦', name: '양말' },
  { icon: '☕', name: '커피' },
];
export const JUNK_SIZE = { height: 0.11, minHeight: 40, aspect: 1 };
// 놓쳐도 되는 모드에서 잘못 먹으면 이 시간 동안 간식을 못 먹는다.
export const SICK_MS = 2_000;
// 한꺼번에 화면에 있을 수 있는 개수
export const MAX_JUNK = 3;
const JUNK_CHANCE = 0.65;
const JUNK_SPOTS = [0.14, 0.23, 0.32, 0.41, 0.5, 0.59, 0.68, 0.77, 0.86];
// 간식을 받는 길을 막지 않도록 지금 간식에서 떨어뜨리는 거리(경기장 너비의 비율)
const JUNK_GAP = 0.26;
const FISH_CHANCE = 0.4;
const BONUS_MS = 850;
const LANES = [0.22, 0.77, 0.51, 0.32, 0.72];

export function churuFallTime(caught) {
  return Math.max(CHURU_MIN_FALL_MS, Math.round(CHURU_FALL_MS * 0.92 ** caught));
}

// 이 점수를 얻으려면 적어도 몇 개를 받아야 하는지 구한다. 나올 수 없는 점수는 null이다.
// 첫 간식은 항상 츄르라서 놓치면 끝나는 모드에서는 츄르를 하나 이상 받는다. 놓쳐도 되는 모드는 firstCaught를 false로 준다.
export function fewestTreats(score, firstCaught = true) {
  const { churu, fish } = TREATS;
  if (score === 0) return 0;
  for (let fishes = Math.floor((score - (firstCaught ? churu.points : 0)) / fish.points); fishes >= 0; fishes -= 1) {
    const rest = score - fishes * fish.points;
    if (rest % churu.points === 0) return fishes + rest / churu.points;
  }
  return null;
}

const touches = (cat, item, halfHeight, aspect, width, height, catWidth) =>
  Math.abs(cat.x - item.x) * width <= halfHeight * aspect + catWidth * 0.32
  && Math.abs(cat.y - item.y) * height <= halfHeight + catWidth * 0.26;

export class ChuruGame {
  constructor({ seconds = Infinity, random = Math.random, fallScale = 1, targetScore } = {}) {
    this.random = random;
    this.limit = seconds * 1_000;
    this.targetScore = targetScore;
    this.fallScale = fallScale;
    this.endAt = Infinity;
    // 받거나 놓쳐서 지나간 간식 수
    this.turn = 0;
    this.kind = 'churu';
    // 간식 이미지가 준비되어 start가 불리기 전에는 떨어뜨리지 않는다.
    this.dropAt = Infinity;
    this.caught = 0;
    this.score = 0;
    this.bonus = null;
    this.bonusUntil = 0;
    this.result = null;
    this.junk = [];
    this.sickUntil = 0;
  }

  // 놓치면 끝나는 모드에서는 먹으면 안 되는 것을 먹어도 끝난다.
  get strict() {
    return this.limit === Infinity && !this.targetScore;
  }

  start(now) {
    if (this.dropAt !== Infinity) return;
    this.dropAt = now + CHURU_START_MS;
    this.endAt = this.dropAt + this.limit;
  }

  // 지나간 간식 자리에 알림을 띄우고 다음 간식을 준비한다.
  next(now, bonus) {
    this.turn += 1;
    this.kind = this.random() < FISH_CHANCE ? 'fish' : 'churu';
    this.bonus = { ...bonus, id: this.turn };
    this.bonusUntil = now + BONUS_MS;
    this.dropAt = now + CHURU_NEXT_MS;
    this.addJunk();
  }

  // 대결하는 두 화면에서 같은 순서로 떨어지도록, 떨어뜨리지 않을 때도 난수를 똑같이 쓴다.
  addJunk() {
    const [chance, spot, item, delay] = Array.from({ length: 4 }, () => this.random());
    if (chance >= JUNK_CHANCE) return;
    const lane = LANES[this.turn % LANES.length];
    const spots = JUNK_SPOTS.filter((x) => Math.abs(x - lane) >= JUNK_GAP);
    const fall = churuFallTime(this.caught) * this.fallScale;
    this.junk.push({
      id: this.turn, ...JUNK[Math.floor(item * JUNK.length)],
      x: spots[Math.floor(spot * spots.length)], dropAt: this.dropAt + delay * fall * 0.3, fall,
    });
    if (this.junk.length > MAX_JUNK) this.junk.shift();
  }

  // 지금 보이는 것만 돌려준다. 고양이에게 닿은 것은 eaten으로 알려 준다.
  dropJunk(now, cat, width, height, catWidth) {
    this.junk = this.junk.filter(({ dropAt, fall }) => now < dropAt + fall);
    const size = height > 0 ? Math.max(JUNK_SIZE.height, JUNK_SIZE.minHeight / height) : JUNK_SIZE.height;
    const shown = this.junk.filter(({ dropAt }) => now >= dropAt)
      .map((item) => ({ ...item, y: CHURU_FLOOR * (now - item.dropAt) / item.fall - size / 2 }));
    const eaten = now >= this.sickUntil && cat && width > 0 && height > 0
      ? shown.find((item) => touches(cat, item, size * height / 2, JUNK_SIZE.aspect, width, height, catWidth)) : undefined;
    return { shown, eaten };
  }

  snapshot(now, cat, width, height, catWidth) {
    const progress = (now - this.dropAt) / (churuFallTime(this.caught) * this.fallScale);
    let packet = null;
    if (!this.result && now >= this.endAt) {
      this.result = { score: this.score, treats: this.caught, reason: 'time' };
    }
    let junk = [];
    if (!this.result) {
      const { shown, eaten } = this.dropJunk(now, cat, width, height, catWidth);
      junk = shown;
      if (eaten && this.strict) {
        this.result = { score: this.score, treats: this.caught, reason: 'junk', junk: eaten.name };
      } else if (eaten) {
        this.sickUntil = now + SICK_MS;
        this.junk = this.junk.filter(({ id }) => id !== eaten.id);
        junk = shown.filter(({ id }) => id !== eaten.id);
        this.bonus = { x: eaten.x, y: eaten.y, sick: true, id: `sick-${eaten.id}` };
        this.bonusUntil = now + BONUS_MS;
      }
    }
    const sick = now < this.sickUntil;
    if (!this.result && progress >= 0) {
      const fall = Math.min(1, progress);
      const drift = Math.sin(Math.PI * fall) * (this.turn % 2 === 0 ? 0.04 : -0.04);
      const treat = TREATS[this.kind];
      const packetHeight = height > 0 ? Math.max(treat.height, treat.minHeight / height) : treat.height;
      packet = {
        kind: this.kind,
        x: LANES[this.turn % LANES.length] + drift,
        y: CHURU_FLOOR * fall - packetHeight / 2,
      };
      if (progress >= 1 && this.strict) {
        this.result = { score: this.score, treats: this.caught, reason: 'churu-missed' };
      } else if (progress >= 1) {
        this.next(now, { x: packet.x, y: packet.y, missed: true });
        packet = null;
      } else if (!sick && cat && width > 0 && height > 0) {
        if (touches(cat, packet, packetHeight * height / 2, treat.aspect, width, height, catWidth)) {
          this.caught += 1;
          this.score += treat.points;
          if (this.targetScore && this.score >= this.targetScore) {
            this.result = { score: this.score, treats: this.caught, reason: 'target' };
          } else {
            this.next(now, { ...packet, points: treat.points });
          }
          packet = null;
        }
      }
    }
    return {
      packet, junk, sick, bonus: now < this.bonusUntil ? this.bonus : null,
      caught: this.caught, score: this.score, result: this.result,
      seconds: this.limit === Infinity ? null : Math.ceil(Math.min(this.limit, Math.max(0, this.endAt - now)) / 1_000),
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
    // 손가락을 따라오는 중인지 나타낸다. 손을 놓아도 도착할 때까지 유지한다.
    this.following = false;
    // 지난 프레임 뒤로 손가락이 직접 옮긴 거리
    this.carried = { x: 0, y: 0 };
  }

  aim(x, y) {
    this.destination = { x: clamp(x), y: clamp(y) };
    this.following = false;
  }

  // 누른 곳으로 재빨리 데려온다.
  call(x, y) {
    this.aim(x, y);
    this.following = true;
  }

  // 손가락이 움직인 만큼 바로 옮긴다. 아직 좁히지 못한 거리는 advance가 이어서 좁힌다.
  drag(x, y) {
    const from = this.destination;
    this.call(x, y);
    const nextX = clamp(this.x + this.destination.x - from.x);
    const nextY = clamp(this.y + this.destination.y - from.y);
    this.carried.x += nextX - this.x;
    this.carried.y += nextY - this.y;
    this.x = nextX;
    this.y = nextY;
  }

  advance(elapsed, width, height, catWidth) {
    const dx = (this.destination.x - this.x) * width;
    const dy = (this.destination.y - this.y) * height;
    const remaining = Math.hypot(dx, dy);
    const time = Math.max(0, Math.min(elapsed, 100));
    const carriedX = this.carried.x * width;
    const carried = Math.hypot(carriedX, this.carried.y * height);
    this.carried = { x: 0, y: 0 };
    if ((!remaining && !carried) || width <= 0 || height <= 0) {
      advanceCatGait(this, 0, 0, time, catWidth);
      this.frame = null;
      return;
    }

    const speed = Math.max(320, Math.min(840, width * 0.9));
    const travel = this.following && remaining > 0.5
      ? remaining * (1 - Math.exp(-time / DRAG_FOLLOW_MS))
      : Math.min(remaining, speed * time / 1_000);
    const fraction = remaining ? travel / remaining : 0;
    if (travel === remaining) {
      this.x = this.destination.x;
      this.y = this.destination.y;
    } else {
      this.x += dx * fraction / width;
      this.y += dy * fraction / height;
    }

    // Keep the four walking frames readable at the pace needed to catch falling packets.
    advanceCatGait(this, carriedX + dx * fraction, Math.min(carried + travel, time * 0.14), time, catWidth);
  }
}
