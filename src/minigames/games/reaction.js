// 자는 고양이가 눈을 뜨는 순간 누른다. 빠를수록 점수가 크고, 먼저 누르면 벌로 쉰다.
const EARLY_LOCK = 1;
const REST = 0.5;

function sleep(state, rng) {
  state.phase = 'wait';
  state.timer = rng.range(0.8, 2.2) / Math.sqrt(state.pace);
}

export default {
  id: 'reaction', name: '눈치 빠른 냥', icon: '👀', color: '#d9b35b', cat: 'gray', seconds: 30, maxScore: 2300,
  questGoals: [300, 400, 500, 600],
  detail: '꾸벅꾸벅 조는 고양이가 눈을 번쩍 뜨면 바로 눌러요. 빠를수록 점수가 커요.',
  guide: {
    line: '자는 고양이가 눈을 번쩍! 그 순간 눌러요',
    score: [
      { art: '😼', big: '+100', text: '빠르면 최대' },
      { art: '😴', big: '1초', text: '먼저 누르면 쉬기', bad: true },
    ],
    keys: [
      { act: '누르기', keyboard: ['Space', '클릭'], touch: ['화면 누르기'] },
    ],
    how: [
      ['번쩍 뜨면 바로', '빠를수록 점수가 커요. 조금 늦어도 10점은 받아요.'],
      ['성급하면 안 돼요', '눈뜨기 전에 누르면 1초 동안 쉬어야 해요.'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = { score: 0, pace, phase: 'wait', timer: 0, since: 0, last: null, best: null };
    sleep(state, rng);
    return state;
  },
  update(state, dt, rng) {
    state.timer -= dt;
    if (state.phase === 'go') state.since += dt;
    if (state.phase === 'wait' && state.timer <= 0) {
      state.phase = 'go';
      state.since = 0;
    } else if (state.phase === 'go' && state.since > 1.5) {
      state.last = { text: '너무 늦었어요', good: false };
      state.phase = 'rest';
      state.timer = REST;
    } else if ((state.phase === 'rest' || state.phase === 'early') && state.timer <= 0) sleep(state, rng);
  },
  input(state, event) {
    if (event.type === 'key' && event.key !== 'action') return;
    if (state.phase === 'wait') {
      state.phase = 'early';
      state.timer = EARLY_LOCK;
      state.last = { text: '너무 빨라요!', good: false };
    } else if (state.phase === 'go') {
      const ms = Math.round(state.since * 1000);
      const points = Math.max(10, Math.round(100 - ms / 5));
      state.score += points;
      state.best = state.best === null ? ms : Math.min(state.best, ms);
      state.last = { text: `${ms}ms · +${points}`, good: true };
      state.phase = 'rest';
      state.timer = REST;
    }
  },
  view(state) {
    const awake = state.phase === 'go';
    return [
      { kind: 'emoji', text: awake ? '😼' : state.phase === 'early' ? '😾' : '😴', x: 0.5, y: 0.5, size: 0.3 },
      { kind: 'text', text: awake ? '지금!' : state.phase === 'early' ? '기다려요…' : '쉿…', x: 0.5, y: 0.2, size: 0.07, tone: awake ? 'good' : undefined },
      ...(state.last ? [{ kind: 'text', text: state.last.text, x: 0.5, y: 0.82, size: 0.05, tone: state.last.good ? 'good' : 'bad' }] : []),
      ...(state.best !== null ? [{ kind: 'text', text: `최고 반응 ${state.best}ms`, x: 0.5, y: 0.92, size: 0.035 }] : []),
    ];
  },
};
