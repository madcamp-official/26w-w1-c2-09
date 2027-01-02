import { inBox } from '../runtime.js';

// 아홉 구멍에서 나오는 쥐를 눌러 잡는다. 금빛 쥐는 점수가 크고, 호랑이를 누르면 감점이다.
const HOLES = Array.from({ length: 9 }, (_, i) => ({ x: 0.26 + (i % 3) * 0.24, y: 0.3 + Math.floor(i / 3) * 0.24, w: 0.18, h: 0.19 }));
const MISS_LOCK = 0.3;
const TIGER_LOCK = 0.6;
const TIGER_PENALTY = 20;

export default {
  id: 'mice', name: '쥐 잡기', icon: '🐭', color: '#a98b6d', cat: 'gray', seconds: 30, maxScore: 2500,
  questGoals: [180, 240, 300, 360],
  detail: '구멍에서 고개를 내미는 쥐를 재빨리 눌러요. 금빛 쥐는 25점, 호랑이는 누르면 감점!',
  rules: [
    { keyboard: '쥐가 나온 구멍을 *클릭*하거나 숫자 *1~9*(왼쪽 위부터)를 눌러요.', touch: '쥐가 나온 구멍을 *눌러요*.' },
    '쥐는 *10점*, 금빛 쥐는 *25점*이에요. *!호랑이를 누르면 20점이 줄어요*. 빈 구멍을 누르면 잠깐 누를 수 없어요.',
  ],
  init(rng, { pace }) {
    return { score: 0, pace, holes: HOLES.map(() => null), spawn: 0.4, lock: 0, hits: [] };
  },
  update(state, dt, rng) {
    state.lock = Math.max(0, state.lock - dt);
    state.hits = state.hits.filter((hit) => (hit.t -= dt) > 0);
    state.holes = state.holes.map((mouse) => (mouse && (mouse.life -= dt) > 0 ? mouse : null));
    state.spawn -= dt;
    if (state.spawn > 0) return;
    state.spawn = rng.range(0.45, 0.75) / state.pace;
    const empty = state.holes.flatMap((mouse, i) => (mouse ? [] : [i]));
    if (!empty.length) return;
    const roll = rng();
    state.holes[rng.pick(empty)] = { life: rng.range(0.8, 1.1) / state.pace, gold: roll < 0.12, tiger: roll > 0.82 };
  },
  input(state, event) {
    if (state.lock > 0) return;
    let index = -1;
    if (event.type === 'tap') index = HOLES.findIndex((hole) => inBox(event, hole));
    else if (/^n[1-9]$/.test(event.key)) index = Number(event.key.slice(1)) - 1;
    if (index < 0) return;
    const mouse = state.holes[index];
    if (!mouse) {
      state.lock = MISS_LOCK;
      state.hits.push({ i: index, text: '빈 구멍', good: false, t: 0.35 });
      return;
    }
    if (mouse.tiger) {
      state.score = Math.max(0, state.score - TIGER_PENALTY);
      state.holes[index] = null;
      state.lock = TIGER_LOCK;
      state.hits.push({ i: index, text: `어흥! -${TIGER_PENALTY}`, good: false, t: 0.5 });
      return;
    }
    const points = mouse.gold ? 25 : 10;
    state.score += points;
    state.holes[index] = null;
    state.hits.push({ i: index, text: `+${points}`, good: true, t: 0.4 });
  },
  view(state) {
    return [
      ...HOLES.map((hole, i) => ({ kind: 'box', x: hole.x, y: hole.y + 0.05, w: hole.w, h: 0.07, color: '#3b2a20', radius: 0.5 })),
      ...HOLES.map((hole, i) => ({ kind: 'text', text: String(i + 1), x: hole.x - 0.07, y: hole.y + 0.08, size: 0.03, opacity: 0.6 })),
      ...state.holes.flatMap((mouse, i) => (mouse ? [{ kind: 'emoji', text: mouse.tiger ? '🐯' : mouse.gold ? '🐹' : '🐭', x: HOLES[i].x, y: HOLES[i].y, size: 0.12 }] : [])),
      ...state.hits.map(({ i, text, good }) => ({ kind: 'text', text, x: HOLES[i].x, y: HOLES[i].y - 0.1, size: 0.045, tone: good ? 'good' : 'bad' })),
    ];
  },
};
