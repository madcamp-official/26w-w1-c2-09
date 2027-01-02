// 달려오는 오이를 점프로 넘는다. 부딪히면 잠깐 멈추고, 떠 있는 생선을 먹으면 보너스.
const GROUND = 0.78;
const CAT_X = 0.2;
const GRAVITY = 3.4;
const JUMP = -1.55;
// 점프 중에 손을 떼면 올라가는 속도를 이만큼으로 줄여 낮게 뛴다. 오래 누르면 지금처럼 가장 높이 뛴다.
const SHORT_JUMP = -0.75;
const STUN = 0.8;

export default {
  id: 'jump', name: '점프냥', icon: '🥒', color: '#79b86a', cat: 'mochi', seconds: 30, maxScore: 1200, release: true,
  questGoals: [120, 160, 200, 240],
  detail: '달려오는 오이를 점프로 넘어요. 떠 있는 생선을 먹으면 보너스!',
  guide: {
    line: '오이다! 깜짝 놀란 고양이, 폴짝폴짝 넘기',
    score: [
      { art: '🥒', big: '+10', text: '오이를 넘으면' },
      { art: '🐟', big: '+15', text: '생선을 먹으면' },
    ],
    keys: [
      { act: '점프', keyboard: ['Space', '↑', '클릭'], touch: ['화면 누르기'] },
    ],
    how: [
      ['낮게, 높이', '짧게 누르면 낮게, 길게 누르면 높이 뛰어요.'],
      ['오이에 부딪히면', '깜짝 놀라 잠깐 멈춰요. 점수는 그대로!'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    return { score: 0, pace, y: GROUND, vy: 0, items: [], spawn: 1, stun: 0, speed: 0.42, cleared: 0, pop: null };
  },
  update(state, dt, rng) {
    state.speed = Math.min(0.9, state.speed + dt * 0.008);
    const speed = state.speed * state.pace;
    if (state.pop && (state.pop.t -= dt) <= 0) state.pop = null;
    state.vy += GRAVITY * dt;
    state.y = Math.min(GROUND, state.y + state.vy * dt);
    if (state.y >= GROUND) state.vy = 0;
    if (state.stun > 0) {
      state.stun -= dt;
      return;
    }
    state.spawn -= dt;
    if (state.spawn <= 0) {
      state.spawn = rng.range(0.9, 1.6) / state.pace;
      state.items.push({ x: 1.05, kind: 'cucumber' });
      if (rng() < 0.35) state.items.push({ x: 1.05 + rng.range(0.15, 0.3), kind: 'fish', y: GROUND - rng.range(0.22, 0.32) });
    }
    for (const item of state.items) {
      item.x -= speed * dt;
      if (item.done) continue;
      if (item.kind === 'cucumber') {
        if (Math.abs(item.x - CAT_X) < 0.05 && state.y > GROUND - 0.08) {
          item.done = item.hit = true;
          state.stun = STUN;
          state.pop = { text: '꽈당!', good: false, t: 0.6 };
        } else if (item.x < CAT_X - 0.05) {
          item.done = true;
          state.score += 10;
          state.cleared += 1;
        }
      } else if (Math.abs(item.x - CAT_X) < 0.05 && Math.abs(item.y - state.y) < 0.09) {
        item.done = item.eaten = true;
        state.score += 15;
        state.pop = { text: '+15', good: true, t: 0.5 };
      }
    }
    state.items = state.items.filter((item) => item.x > -0.1 && !item.eaten && !item.hit);
  },
  input(state, event) {
    if (event.type === 'release') {
      if (['action', 'up', 'tap'].includes(event.key) && state.vy < SHORT_JUMP) state.vy = SHORT_JUMP;
      return;
    }
    if (event.type === 'key' && !['action', 'up'].includes(event.key)) return;
    if (state.stun > 0 || state.y < GROUND) return;
    state.vy = JUMP;
    state.y = GROUND - 0.001;
  },
  view(state) {
    return [
      { kind: 'box', x: 0.5, y: GROUND + 0.06, w: 1, h: 0.04, color: '#6b8f4e' },
      ...state.items.map((item) => item.kind === 'cucumber'
          ? { kind: 'emoji', text: '🥒', x: item.x, y: GROUND, size: 0.09, angle: 90 }
          : { kind: 'emoji', text: '🐟', x: item.x, y: item.y, size: 0.07 }),
      { kind: 'cat', x: CAT_X, y: state.y - 0.02, size: 0.15, opacity: state.stun > 0 ? 0.55 : 1 },
      ...(state.pop ? [{ kind: 'text', text: state.pop.text, x: CAT_X, y: state.y - 0.18, size: 0.05, tone: state.pop.good ? 'good' : 'bad' }] : []),
      { kind: 'text', text: `넘은 오이 ${state.cleared}`, x: 0.5, y: 0.1, size: 0.045 },
    ];
  },
};
