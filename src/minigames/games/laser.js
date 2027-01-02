import { clamp, near } from '../runtime.js';

// 레이저 점을 쫓는다. 누른 곳으로 고양이가 달려가고, 누른 채 끌면 따라온다. 고양이가 점에 닿으면 잡는다.
const CAT_SPEED = 0.85;
const CATCH_RADIUS = 0.07;
const MUNCH = 0.3;
const KEY_STEP = 0.18;

function place(state, rng) {
  // 고양이 바로 옆에는 다시 나오지 않게 한다.
  do {
    state.dot.x = rng.range(0.1, 0.9);
    state.dot.y = rng.range(0.2, 0.88);
  } while (near(state.dot, state.cat, 0.25));
  const angle = rng.range(0, Math.PI * 2);
  const speed = Math.min(0.6, 0.22 + state.caught * 0.015) * state.pace;
  state.dot.vx = Math.cos(angle) * speed;
  state.dot.vy = Math.sin(angle) * speed;
}

export default {
  id: 'laser', name: '레이저 잡기', icon: '🔴', color: '#e8826f', cat: 'mochi', seconds: 30, maxScore: 1200, drag: true,
  questGoals: [60, 80, 100, 120],
  detail: '누른 곳으로 고양이가 달려가요. 레이저 점에 고양이가 닿으면 잡아요!',
  guide: {
    line: '빨간 점이 도망간다! 30초 동안 쫓아가서 콱!',
    score: [
      { art: '🔴', big: '+10', text: '레이저를 잡으면' },
    ],
    keys: [
      { act: '달려가기', keyboard: ['클릭', '←', '↑', '↓', '→'], touch: ['콕 누르기'] },
      { act: '따라가기', keyboard: ['누른 채 끌기'], touch: ['누른 채 끌기'] },
    ],
    how: [
      ['콱 잡기', '고양이가 레이저 점에 닿기만 하면 잡아요.'],
      ['점점 빨라져요', '잡을수록 레이저 점이 더 빨리 도망가요.'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = { score: 0, caught: 0, pace, munch: 0, dot: {}, cat: { x: 0.5, y: 0.7 }, dest: null, pop: null, facing: 1 };
    place(state, rng);
    return state;
  },
  update(state, dt, rng) {
    const { dot, cat } = state;
    dot.x += dot.vx * dt;
    dot.y += dot.vy * dt;
    if (dot.x < 0.06 || dot.x > 0.94) dot.vx *= -1;
    if (dot.y < 0.16 || dot.y > 0.9) dot.vy *= -1;
    dot.x = clamp(dot.x, 0.06, 0.94);
    dot.y = clamp(dot.y, 0.16, 0.9);
    if (state.pop && (state.pop.t -= dt) <= 0) state.pop = null;
    if (state.munch > 0) {
      state.munch -= dt;
      return;
    }
    if (state.dest) {
      const dx = state.dest.x - cat.x;
      const dy = state.dest.y - cat.y;
      const distance = Math.hypot(dx, dy);
      const step = CAT_SPEED * dt;
      if (distance <= step) {
        cat.x = state.dest.x;
        cat.y = state.dest.y;
      } else {
        cat.x += (dx / distance) * step;
        cat.y += (dy / distance) * step;
      }
      if (Math.abs(dx) > 0.01) state.facing = Math.sign(dx);
    }
    if (!near(cat, dot, CATCH_RADIUS)) return;
    state.caught += 1;
    state.score += 10;
    state.munch = MUNCH;
    state.pop = { text: '+10', x: cat.x, y: cat.y - 0.12, t: 0.5 };
    place(state, rng);
  },
  input(state, event) {
    if (event.type === 'tap') {
      state.dest = { x: clamp(event.x, 0.05, 0.95), y: clamp(event.y, 0.15, 0.92) };
      return;
    }
    const move = { left: [-KEY_STEP, 0], right: [KEY_STEP, 0], up: [0, -KEY_STEP], down: [0, KEY_STEP] }[event.key];
    if (!move) return;
    const from = state.dest ?? state.cat;
    state.dest = { x: clamp(from.x + move[0], 0.05, 0.95), y: clamp(from.y + move[1], 0.15, 0.92) };
  },
  view(state) {
    return [
      { kind: 'emoji', text: '🔴', x: state.dot.x, y: state.dot.y, size: 0.05 },
      ...(state.dest ? [{ kind: 'emoji', text: '🐾', x: state.dest.x, y: state.dest.y, size: 0.05, opacity: 0.45 }] : []),
      { kind: 'cat', x: state.cat.x, y: state.cat.y - 0.04, size: 0.15, flip: state.facing < 0 },
      ...(state.pop ? [{ kind: 'text', text: state.pop.text, x: state.pop.x, y: state.pop.y, size: 0.05, tone: 'good' }] : []),
      { kind: 'text', text: `잡은 점 ${state.caught}`, x: 0.5, y: 0.08, size: 0.045 },
    ];
  },
};
