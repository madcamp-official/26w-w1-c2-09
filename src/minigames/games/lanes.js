// 세 줄로 떨어지는 오이를 피하고 생선은 받는다. 시간이 지날수록 빨리 떨어진다.
const LANES = [0.3, 0.5, 0.7];
const CAT_Y = 0.84;
const HIT_BLINK = 0.6;
// 처음 속도와 1초마다 더해지는 속도. 30초가 되면 처음의 두 배쯤 된다.
const START_SPEED = 0.5;
const SPEED_UP = 0.017;

export default {
  id: 'lanes', name: '오이 피하기', icon: '🙀', color: '#8fc27a', cat: 'siamese', seconds: 30, maxScore: 1800,
  questGoals: [150, 200, 250, 300],
  detail: '세 줄로 떨어지는 오이를 좌우로 피하고, 생선은 받아 먹어요. 갈수록 빨라져요!',
  guide: {
    line: '오이 비가 내린다! 요리조리 피하고 생선은 냠냠',
    score: [
      { art: '🥒', big: '+5', text: '오이를 피하면' },
      { art: '🐟', big: '+15', text: '생선을 받으면' },
      { art: '🙀', big: '-10', text: '오이에 맞으면', bad: true },
    ],
    keys: [
      { act: '줄 바꾸기', keyboard: ['←', '→', '클릭'], touch: ['줄 누르기'] },
    ],
    how: [
      ['세 줄 사이로', '오이가 없는 줄로 쏙! 생선이 오는 줄로는 달려가세요.'],
      ['점점 빨라져요', '시간이 지날수록 더 빨리 떨어져요.'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    return { score: 0, pace, lane: 1, items: [], spawn: 0.6, blink: 0, dodged: 0, pop: null, time: 0 };
  },
  update(state, dt, rng) {
    state.time += dt;
    state.blink = Math.max(0, state.blink - dt);
    if (state.pop && (state.pop.t -= dt) <= 0) state.pop = null;
    state.spawn -= dt;
    if (state.spawn <= 0) {
      state.spawn = rng.range(0.45, 0.7) / state.pace / (1 + state.time * 0.015);
      state.items.push({ lane: rng.int(0, 2), y: 0.05, kind: rng() < 0.22 ? 'fish' : 'cucumber' });
    }
    const speed = (START_SPEED + state.time * SPEED_UP) * state.pace;
    for (const item of state.items) {
      item.y += speed * dt;
      if (item.done || item.y < CAT_Y - 0.05) continue;
      item.done = true;
      const hit = item.lane === state.lane;
      if (item.kind === 'fish') {
        if (hit) {
          state.score += 15;
          item.eaten = true;
          state.pop = { text: '+15', good: true, t: 0.4 };
        }
      } else if (hit && state.blink <= 0) {
        state.score = Math.max(0, state.score - 10);
        state.blink = HIT_BLINK;
        item.eaten = true;
        state.pop = { text: '-10', good: false, t: 0.5 };
      } else {
        state.score += 5;
        state.dodged += 1;
      }
    }
    state.items = state.items.filter((item) => item.y < 1.05 && !item.eaten);
  },
  input(state, event) {
    if (event.type === 'tap') {
      state.lane = LANES.reduce((best, x, i) => (Math.abs(event.x - x) < Math.abs(event.x - LANES[best]) ? i : best), 0);
      return;
    }
    if (event.key === 'left') state.lane = Math.max(0, state.lane - 1);
    if (event.key === 'right') state.lane = Math.min(2, state.lane + 1);
  },
  view(state) {
    return [
      ...LANES.map((x) => ({ kind: 'box', x, y: 0.5, w: 0.17, h: 0.98, color: '#20332a', opacity: 0.35, radius: 0.1 })),
      ...state.items.map((item) => ({ kind: 'emoji', text: item.kind === 'fish' ? '🐟' : '🥒', x: LANES[item.lane], y: item.y, size: 0.08 })),
      { kind: 'cat', x: LANES[state.lane], y: CAT_Y, size: 0.14, opacity: state.blink > 0 ? 0.5 : 1 },
      ...(state.pop ? [{ kind: 'text', text: state.pop.text, x: LANES[state.lane], y: CAT_Y - 0.15, size: 0.05, tone: state.pop.good ? 'good' : 'bad' }] : []),
      { kind: 'text', text: `피한 오이 ${state.dodged}`, x: 0.5, y: 0.06, size: 0.04 },
    ];
  },
};
