import { inBox } from '../runtime.js';

// 위에 '글자!'가 뜨면 글자 뜻과 같은 색을, '색깔!'이 뜨면 글자가 칠해진 색을 고른다.
const INKS = [
  { name: '빨강', hex: '#e5534b' }, { name: '파랑', hex: '#4c8fe0' }, { name: '초록', hex: '#3fae6a' },
  { name: '노랑', hex: '#e8b923' }, { name: '보라', hex: '#a06ee0' },
];
const SWATCHES = [0.25, 0.5, 0.75].map((x) => ({ x, y: 0.75, w: 0.18, h: 0.16 }));
const ANSWER_COOLDOWN = 0.2;

// 글자 뜻과 글자 색은 늘 달라서, 보기에는 둘 다 나와 헷갈린다.
function newWord(state, rng) {
  const [ink, word, other] = rng.shuffle(INKS.map((_, i) => i));
  state.ink = ink;
  state.word = word;
  state.rule = rng() < 0.5 ? 'word' : 'ink';
  state.answer = state.rule === 'word' ? word : ink;
  state.options = rng.shuffle([ink, word, other]);
}

export default {
  id: 'colors', name: '색깔 냥', icon: '🎨', color: '#e58fb5', cat: 'mochi', seconds: 30, maxScore: 3000,
  questGoals: [150, 210, 270, 330],
  detail: "'글자!'면 글자 뜻의 색, '색깔!'이면 글자가 칠해진 색을 골라요.",
  guide: {
    line: '빨강이라고 써 있는데 파란색? 헷갈리면 지는 거예요',
    score: [
      { art: '🎨', big: '+10', text: '맞히면' },
      { art: '🔥', big: '+20', text: '연속으로 맞히면 최대' },
      { art: '🙀', big: '-5', text: '틀리면', bad: true },
    ],
    keys: [
      { act: '고르기', keyboard: ['클릭', '1~3'], touch: ['색 공 누르기'] },
    ],
    how: [
      ['글자!가 뜨면', '글자가 뜻하는 색을 골라요.'],
      ['색깔!이 뜨면', '글자가 칠해진 색을 골라요. 글자는 읽지 마세요!'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = { score: 0, pace, streak: 0, cooldown: 0, flash: null };
    newWord(state, rng);
    return state;
  },
  update(state, dt) {
    state.cooldown = Math.max(0, state.cooldown - dt);
    if (state.flash && (state.flash.t -= dt) <= 0) state.flash = null;
  },
  input(state, event, rng) {
    if (state.cooldown > 0) return;
    let pick = -1;
    if (event.type === 'tap') pick = SWATCHES.findIndex((s) => inBox(event, s));
    else if (/^n[1-3]$/.test(event.key)) pick = Number(event.key.slice(1)) - 1;
    if (pick < 0) return;
    state.cooldown = ANSWER_COOLDOWN;
    if (state.options[pick] === state.answer) {
      const points = 10 + Math.min(state.streak, 10);
      state.score += points;
      state.streak += 1;
      state.flash = { text: `+${points}`, good: true, t: 0.4 };
    } else {
      state.score = Math.max(0, state.score - 5);
      state.streak = 0;
      state.flash = { text: '-5', good: false, t: 0.4 };
    }
    newWord(state, rng);
  },
  view(state) {
    return [
      { kind: 'box', x: 0.5, y: 0.16, w: 0.26, h: 0.1, color: state.rule === 'word' ? '#fff3dc' : '#3f271e', radius: 0.3 },
      { kind: 'text', text: state.rule === 'word' ? '글자!' : '색깔!', x: 0.5, y: 0.16, size: 0.07,
        color: state.rule === 'word' ? '#3f271e' : '#fff3dc' },
      { kind: 'text', text: INKS[state.word].name, x: 0.5, y: 0.4, size: 0.16, color: INKS[state.ink].hex },
      ...SWATCHES.flatMap((s, i) => [
        { kind: 'text', text: '●', x: s.x, y: s.y, size: 0.2, color: INKS[state.options[i]].hex },
        { kind: 'emoji', text: '🧶', x: s.x + 0.05, y: s.y + 0.06, size: 0.06 },
        { kind: 'text', text: String(i + 1), x: s.x - 0.08, y: s.y - 0.07, size: 0.03 },
      ]),
      { kind: 'text', text: `연속 ${state.streak}`, x: 0.88, y: 0.08, size: 0.04 },
      ...(state.flash ? [{ kind: 'text', text: state.flash.text, x: 0.5, y: 0.56, size: 0.06, tone: state.flash.good ? 'good' : 'bad' }] : []),
    ];
  },
};
