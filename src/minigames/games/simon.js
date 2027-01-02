import { inBox } from '../runtime.js';

// 반짝이는 발바닥 순서를 기억했다가 그대로 누른다. 맞히면 순서가 하나씩 길어진다.
const PADS = [
  { key: 'up', x: 0.5, y: 0.27, color: '#ef7a6b' },
  { key: 'right', x: 0.72, y: 0.52, color: '#f0c64a' },
  { key: 'down', x: 0.5, y: 0.77, color: '#5fb6e0' },
  { key: 'left', x: 0.28, y: 0.52, color: '#7dc79b' },
].map((pad) => ({ ...pad, w: 0.2, h: 0.2 }));
const START_LENGTH = 3;
const MAX_LENGTH = 8;

function newRound(state, rng) {
  state.sequence = Array.from({ length: state.length }, () => rng.int(0, PADS.length - 1));
  state.phase = 'show';
  state.shown = 0;
  state.timer = 0.6;
  state.typed = 0;
}

export default {
  id: 'simon', name: '냥냥 따라하기', icon: '🐾', color: '#ef9a6b', cat: 'mochi', seconds: 30, maxScore: 1000,
  questGoals: [80, 110, 140, 170],
  detail: '반짝이는 발바닥 순서를 기억했다가 똑같이 눌러요.',
  guide: {
    line: '반짝반짝 발바닥! 순서를 외워서 그대로 따라 하기',
    score: [
      { art: '🐾', big: '×10', text: '발바닥 개수만큼' },
    ],
    keys: [
      { act: '따라 누르기', keyboard: ['클릭', '←', '↑', '↓', '→'], touch: ['발바닥 누르기'] },
    ],
    how: [
      ['잘 보고 따라 하기', '반짝임이 끝나면 같은 순서로 눌러요. 4개를 다 맞히면 40점!'],
      ['맞히면 길어져요', '순서가 하나씩 늘어나요. 틀리면 하나 짧아져요.'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = { score: 0, pace, length: START_LENGTH, rounds: 0, flash: null, feedback: null };
    newRound(state, rng);
    return state;
  },
  update(state, dt, rng) {
    if (state.flash && (state.flash.t -= dt) <= 0) state.flash = null;
    if (state.feedback && (state.feedback.t -= dt) <= 0) state.feedback = null;
    if (state.phase === 'wait') {
      if ((state.timer -= dt) <= 0) newRound(state, rng);
      return;
    }
    if (state.phase !== 'show' || (state.timer -= dt) > 0) return;
    if (state.shown >= state.sequence.length) {
      state.phase = 'input';
      return;
    }
    const beat = 0.55 / state.pace;
    state.flash = { pad: state.sequence[state.shown], t: beat * 0.7 };
    state.shown += 1;
    state.timer = beat;
  },
  input(state, event) {
    if (state.phase !== 'input') return;
    const pad = event.type === 'tap' ? PADS.findIndex((p) => inBox(event, p)) : PADS.findIndex((p) => p.key === event.key);
    if (pad < 0) return;
    state.flash = { pad, t: 0.15 };
    if (pad !== state.sequence[state.typed]) {
      state.length = Math.max(START_LENGTH, state.length - 1);
      state.feedback = { text: '틀렸어요', good: false, t: 0.8 };
      state.phase = 'wait';
      state.timer = 0.8;
      return;
    }
    state.typed += 1;
    if (state.typed < state.sequence.length) return;
    state.score += state.sequence.length * 10;
    state.rounds += 1;
    state.feedback = { text: `+${state.sequence.length * 10}`, good: true, t: 0.8 };
    state.length = Math.min(MAX_LENGTH, state.length + 1);
    state.phase = 'wait';
    state.timer = 0.5;
  },
  view(state) {
    return [
      ...PADS.map((pad, i) => ({ kind: 'box', x: pad.x, y: pad.y, w: pad.w, h: pad.h, color: pad.color, radius: 0.5,
        opacity: state.flash?.pad === i ? 1 : 0.35 })),
      ...PADS.map((pad) => ({ kind: 'emoji', text: '🐾', x: pad.x, y: pad.y, size: 0.09, opacity: 0.8 })),
      { kind: 'text', text: state.phase === 'show' ? '잘 보세요' : state.phase === 'input' ? `따라 누르기 ${state.typed}/${state.sequence.length}` : '',
        x: 0.5, y: 0.52, size: 0.045 },
      ...(state.feedback ? [{ kind: 'text', text: state.feedback.text, x: 0.5, y: 0.1, size: 0.06, tone: state.feedback.good ? 'good' : 'bad' }] : []),
    ];
  },
};
