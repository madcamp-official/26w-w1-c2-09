import { inBox } from '../runtime.js';

// 고양이 카드 짝 맞추기. 판을 다 맞추면 보너스를 받고 새 판이 나온다.
const FACES = ['😺', '😸', '😹', '😻', '😼', '🙀', '😿', '😽'];
const COLS = 4;
const ROWS = 3;
const FLIP_COOLDOWN = 0.12;
const HIDE_AFTER = 0.6;

const slot = (i) => ({ x: 0.2 + (i % COLS) * 0.2, y: 0.28 + Math.floor(i / COLS) * 0.25, w: 0.16, h: 0.21 });

function deal(state, rng) {
  const faces = rng.shuffle(FACES).slice(0, (COLS * ROWS) / 2);
  state.cards = rng.shuffle([...faces, ...faces]).map((face) => ({ face, open: false, done: false }));
  state.picked = [];
}

export default {
  id: 'memory', name: '고양이 짝 맞추기', icon: '🃏', color: '#b48fd8', cat: 'siamese', seconds: 30, maxScore: 2400,
  questGoals: [90, 120, 150, 180],
  detail: '뒤집힌 카드 두 장을 골라 같은 고양이를 찾아요. 판을 다 맞추면 보너스!',
  guide: {
    line: '아까 그 고양이 어디 있었지? 똑같은 얼굴 찾기',
    score: [
      { art: '😺', big: '+15', text: '짝을 맞추면' },
      { art: '🃏', big: '+30', text: '한 판을 다 맞추면' },
    ],
    keys: [
      { act: '뒤집기', keyboard: ['클릭', 'Space'], touch: ['카드 누르기'] },
      { act: '카드 고르기', keyboard: ['←', '↑', '↓', '→'] },
    ],
    how: [
      ['짝 찾기', '카드 두 장을 뒤집어 같은 고양이를 찾아요. 다르면 다시 뒤집히니 자리를 기억하세요.'],
      ['다 맞추면', '보너스를 받고 바로 새 판이 깔려요.'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = { score: 0, pace, cursor: 0, cooldown: 0, hide: 0, boards: 0, pairs: 0 };
    deal(state, rng);
    return state;
  },
  update(state, dt, rng) {
    state.cooldown = Math.max(0, state.cooldown - dt);
    if (state.hide > 0 && (state.hide -= dt) <= 0) {
      for (const i of state.picked) state.cards[i].open = false;
      state.picked = [];
    }
    if (state.cards.every((card) => card.done)) {
      state.score += 30;
      state.boards += 1;
      deal(state, rng);
    }
  },
  input(state, event) {
    let index = -1;
    if (event.type === 'tap') index = state.cards.findIndex((_, i) => inBox(event, slot(i)));
    else if (event.key === 'action') index = state.cursor;
    else {
      const move = { left: -1, right: 1, up: -COLS, down: COLS }[event.key];
      if (move) state.cursor = (state.cursor + move + state.cards.length) % state.cards.length;
      return;
    }
    if (index < 0 || state.cooldown > 0 || state.hide > 0) return;
    const card = state.cards[index];
    if (card.open || card.done) return;
    state.cursor = index;
    state.cooldown = FLIP_COOLDOWN;
    card.open = true;
    state.picked.push(index);
    if (state.picked.length < 2) return;
    const [a, b] = state.picked.map((i) => state.cards[i]);
    if (a.face === b.face) {
      a.done = b.done = true;
      state.score += 15;
      state.pairs += 1;
      state.picked = [];
    } else state.hide = HIDE_AFTER / state.pace;
  },
  view(state) {
    return [
      ...state.cards.flatMap((card, i) => {
        const place = slot(i);
        const shown = card.open || card.done;
        return [
          { kind: 'box', ...place, color: card.done ? '#7dc79b' : shown ? '#fff3dc' : '#6e4f8f', radius: 0.12,
            outline: i === state.cursor ? '#ffd24d' : undefined },
          ...(shown ? [{ kind: 'emoji', text: card.face, x: place.x, y: place.y, size: 0.12, opacity: card.done ? 0.55 : 1 }] : []),
        ];
      }),
      { kind: 'text', text: `맞춘 짝 ${state.pairs} · 완성한 판 ${state.boards}`, x: 0.5, y: 0.08, size: 0.045 },
    ];
  },
};
