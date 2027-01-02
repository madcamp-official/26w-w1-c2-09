import { inBox } from '../runtime.js';

// 잠깐 보인 쥐가 몇 마리였는지 맞힌다.
const CHOICES = [0.25, 0.5, 0.75].map((x) => ({ x, y: 0.78, w: 0.2, h: 0.14 }));

function newRound(state, rng) {
  state.count = rng.int(3, Math.min(12, 6 + state.right));
  state.mice = [];
  while (state.mice.length < state.count) {
    const spot = { x: rng.range(0.12, 0.88), y: rng.range(0.16, 0.6) };
    if (state.mice.every((m) => Math.hypot(m.x - spot.x, m.y - spot.y) > 0.11)) state.mice.push(spot);
  }
  const wrong = rng.shuffle([-2, -1, 1, 2].map((d) => state.count + d).filter((n) => n > 0)).slice(0, 2);
  state.options = rng.shuffle([state.count, ...wrong]);
  state.phase = 'show';
  state.timer = 1.3 / state.pace;
  state.answer = null;
}

export default {
  id: 'counting', name: '쥐 세기', icon: '🔢', color: '#8d9bd6', cat: 'siamese', seconds: 30, maxScore: 600,
  questGoals: [75, 105, 135, 165],
  detail: '잠깐 나타난 쥐가 몇 마리였는지 세 가지 중에서 골라요.',
  guide: {
    line: '우르르 쥐 떼가 지나갔다! 몇 마리였을까?',
    score: [
      { art: '🐭', big: '+15', text: '맞히면' },
    ],
    keys: [
      { act: '고르기', keyboard: ['클릭', '1~3'], touch: ['답 누르기'] },
    ],
    how: [
      ['얼른 세기', '쥐는 잠깐만 보여요. 사라지면 세 가지 답 중에서 골라요.'],
      ['점점 많아져요', '맞힐수록 쥐가 더 많이 나와요.'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = { score: 0, pace, right: 0 };
    newRound(state, rng);
    return state;
  },
  update(state, dt, rng) {
    state.timer -= dt;
    if (state.phase === 'show' && state.timer <= 0) state.phase = 'answer';
    else if (state.phase === 'result' && state.timer <= 0) newRound(state, rng);
  },
  input(state, event) {
    if (state.phase !== 'answer') return;
    let pick = -1;
    if (event.type === 'tap') pick = CHOICES.findIndex((choice) => inBox(event, choice));
    else if (/^n[1-3]$/.test(event.key)) pick = Number(event.key.slice(1)) - 1;
    if (pick < 0) return;
    state.answer = state.options[pick];
    state.phase = 'result';
    state.timer = 0.6;
    if (state.answer === state.count) {
      state.score += 15;
      state.right += 1;
    }
  },
  view(state) {
    const right = state.answer === state.count;
    return [
      ...(state.phase === 'show' || state.phase === 'result'
        ? state.mice.map((m) => ({ kind: 'emoji', text: '🐭', x: m.x, y: m.y, size: 0.08, opacity: state.phase === 'result' ? 0.5 : 1 })) : []),
      ...(state.phase === 'show' ? [] : CHOICES.flatMap((choice, i) => [
        { kind: 'box', ...choice, color: state.phase === 'result' && state.options[i] === state.count ? '#5cc98a' : '#fff3dc', radius: 0.2 },
        { kind: 'text', text: `${state.options[i]}마리`, x: choice.x, y: choice.y, size: 0.05, color: '#3f271e' },
        { kind: 'text', text: String(i + 1), x: choice.x - 0.08, y: choice.y - 0.05, size: 0.03, color: '#3f271e' },
      ])),
      { kind: 'text', text: state.phase === 'show' ? '몇 마리일까요?' : state.phase === 'answer' ? '골라 주세요' : right ? '정답! +15' : `${state.count}마리였어요`,
        x: 0.5, y: 0.08, size: 0.05, tone: state.phase === 'result' ? (right ? 'good' : 'bad') : undefined },
    ];
  },
};
