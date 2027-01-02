// 좌우로 흔들리는 바늘이 초록 칸에 있을 때 낚아챈다. 연속으로 낚으면 칸이 좁아지고 점수가 커진다.
const CAST_COOLDOWN = 0.35;
const MISS_LOCK = 0.5;

function newZone(state, rng) {
  state.width = Math.max(0.1, 0.24 - state.streak * 0.02);
  state.zone = rng.range(state.width / 2 + 0.02, 1 - state.width / 2 - 0.02);
}

export default {
  id: 'fishing', name: '생선 낚시', icon: '🎣', color: '#5fa7c9', cat: 'siamese', seconds: 30, maxScore: 4000,
  questGoals: [160, 220, 280, 340],
  detail: '흔들리는 바늘이 초록 칸에 왔을 때 낚아채요. 연속으로 낚으면 점수가 커져요.',
  guide: {
    line: '흔들흔들 바늘이 초록 칸에 오면… 지금이야!',
    score: [
      { art: '🐟', big: '+20', text: '한 마리 낚으면' },
      { art: '🔥', big: '+45', text: '연속으로 낚으면 최대' },
    ],
    keys: [
      { act: '낚아채기', keyboard: ['Space', '클릭'], touch: ['화면 누르기'] },
    ],
    how: [
      ['딱 맞추기', '바늘이 초록 칸 안에 있을 때 낚아채요.'],
      ['연속 낚시', '안 놓치고 이어서 낚을 때마다 5점씩 더 받아요.'],
      ['놓치면', '잠깐 쉬었다가 다시 던져요.'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = { score: 0, pace, needle: 0, dir: 1, streak: 0, caught: 0, lock: 0, flash: null, zone: 0.5, width: 0.24 };
    newZone(state, rng);
    return state;
  },
  update(state, dt) {
    const speed = (0.75 + Math.min(state.streak, 8) * 0.08) * state.pace;
    state.needle += state.dir * speed * dt;
    if (state.needle > 1) { state.needle = 1; state.dir = -1; }
    if (state.needle < 0) { state.needle = 0; state.dir = 1; }
    state.lock = Math.max(0, state.lock - dt);
    if (state.flash && (state.flash.t -= dt) <= 0) state.flash = null;
  },
  input(state, event, rng) {
    if (event.type === 'key' && event.key !== 'action') return;
    if (state.lock > 0) return;
    if (Math.abs(state.needle - state.zone) <= state.width / 2) {
      const points = 20 + Math.min(state.streak, 5) * 5;
      state.score += points;
      state.streak += 1;
      state.caught += 1;
      state.lock = CAST_COOLDOWN;
      state.flash = { text: `+${points}`, good: true, t: 0.5 };
      newZone(state, rng);
    } else {
      state.streak = 0;
      state.lock = MISS_LOCK;
      state.flash = { text: '놓쳤다', good: false, t: 0.5 };
      newZone(state, rng);
    }
  },
  view(state) {
    const left = 0.1;
    const span = 0.8;
    return [
      { kind: 'box', x: 0.5, y: 0.62, w: span, h: 0.08, color: '#24424f', radius: 0.5 },
      { kind: 'box', x: left + state.zone * span, y: 0.62, w: state.width * span, h: 0.08, color: '#5cc98a', radius: 0.5 },
      { kind: 'box', x: left + state.needle * span, y: 0.62, w: 0.012, h: 0.14, color: '#fff3dc' },
      { kind: 'emoji', text: '🐟', x: left + state.zone * span, y: 0.48, size: 0.08, opacity: state.lock > 0 ? 0.4 : 1 },
      { kind: 'text', text: `낚은 생선 ${state.caught} · 연속 ${state.streak}`, x: 0.5, y: 0.2, size: 0.05 },
      ...(state.flash ? [{ kind: 'text', text: state.flash.text, x: 0.5, y: 0.34, size: 0.07, tone: state.flash.good ? 'good' : 'bad' }] : []),
      { kind: 'cat', x: 0.5, y: 0.86, size: 0.2 },
    ];
  },
};
