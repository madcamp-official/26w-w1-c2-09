import { inBox } from '../runtime.js';

// 상자 속 고양이 찾기. 고양이가 숨은 상자가 섞인 뒤 어느 상자인지 고른다.
const SPOTS = [0.25, 0.5, 0.75];
const box = (spot) => ({ x: spot, y: 0.6, w: 0.2, h: 0.24 });

function newRound(state, rng) {
  state.order = [0, 1, 2];
  state.cat = rng.int(0, 2);
  state.phase = 'peek';
  state.timer = 0.9;
  state.swapsLeft = state.swaps;
  state.swap = null;
  state.picked = null;
}

export default {
  id: 'shell', name: '상자 속 고양이', icon: '📦', color: '#c9955f', cat: 'gray', seconds: 30, maxScore: 600,
  questGoals: [80, 110, 140, 160],
  detail: '고양이가 숨은 상자를 눈으로 쫓다가, 섞기가 끝나면 그 상자를 골라요.',
  guide: {
    line: '고양이가 상자에 쏙! 눈 크게 뜨고 따라가세요',
    score: [
      { art: '📦', big: '+20', text: '고양이를 찾으면' },
    ],
    keys: [
      { act: '고르기', keyboard: ['클릭', '1~3'], touch: ['상자 누르기'] },
    ],
    how: [
      ['눈으로 쫓기', '고양이가 들어간 상자를 놓치지 마세요. 섞기가 끝나면 골라요.'],
      ['맞힐수록 정신없어요', '맞히면 더 많이 섞이고, 틀리면 조금 덜 섞여요.'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = { score: 0, pace, swaps: 3, found: 0 };
    newRound(state, rng);
    return state;
  },
  update(state, dt, rng) {
    state.timer -= dt;
    if (state.phase === 'peek' && state.timer <= 0) {
      state.phase = 'shuffle';
      state.timer = 0;
    }
    if (state.phase === 'shuffle') {
      if (state.swap && (state.swap.t += dt / state.swap.length) >= 1) {
        const { a, b } = state.swap;
        [state.order[a], state.order[b]] = [state.order[b], state.order[a]];
        state.swap = null;
      }
      if (!state.swap) {
        if (state.swapsLeft <= 0) state.phase = 'pick';
        else {
          const a = rng.int(0, 2);
          state.swap = { a, b: (a + rng.int(1, 2)) % 3, t: 0, length: 0.35 / state.pace };
          state.swapsLeft -= 1;
        }
      }
    }
    if (state.phase === 'reveal' && state.timer <= 0) newRound(state, rng);
  },
  input(state, event) {
    if (state.phase !== 'pick') return;
    let spot = -1;
    if (event.type === 'tap') spot = SPOTS.findIndex((x) => inBox(event, box(x)));
    else if (/^n[1-3]$/.test(event.key)) spot = Number(event.key.slice(1)) - 1;
    if (spot < 0) return;
    state.picked = spot;
    state.phase = 'reveal';
    state.timer = 0.7;
    if (state.order[spot] === state.cat) {
      state.score += 20;
      state.found += 1;
      state.swaps = Math.min(12, state.swaps + 1);
    } else state.swaps = Math.max(3, state.swaps - 1);
  },
  view(state) {
    const spotOf = (boxId) => {
      const from = state.order.indexOf(boxId);
      if (!state.swap) return SPOTS[from];
      const { a, b, t } = state.swap;
      if (from === a) return SPOTS[a] + (SPOTS[b] - SPOTS[a]) * t;
      if (from === b) return SPOTS[b] + (SPOTS[a] - SPOTS[b]) * t;
      return SPOTS[from];
    };
    const lift = (boxId) => state.phase === 'peek' || (state.phase === 'reveal' && (boxId === state.cat || state.order[state.picked] === boxId));
    const sprites = [];
    for (let id = 0; id < 3; id++) {
      const x = spotOf(id);
      const up = lift(id);
      if (id === state.cat && up) sprites.push({ kind: 'emoji', text: '🐱', x, y: 0.66, size: 0.11 });
      sprites.push({ kind: 'emoji', text: '📦', x, y: up ? 0.42 : 0.62, size: 0.19, opacity: up ? 0.7 : 1 });
    }
    if (state.phase === 'pick') SPOTS.forEach((x, i) => sprites.push({ kind: 'text', text: String(i + 1), x, y: 0.82, size: 0.04 }));
    const right = state.phase === 'reveal' && state.order[state.picked] === state.cat;
    sprites.push({ kind: 'text', text: { peek: '고양이를 잘 보세요', shuffle: '섞는 중…', pick: '어디 있을까요?', reveal: right ? '찾았다! +20' : '여기 없어요' }[state.phase],
      x: 0.5, y: 0.18, size: 0.055, tone: state.phase === 'reveal' ? (right ? 'good' : 'bad') : undefined });
    return sprites;
  },
};
