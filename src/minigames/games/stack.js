// 좌우로 움직이는 나무 토막을 떨어뜨려 탑을 쌓는다. 겹친 만큼만 남고, 꼭대기에 고양이가 앉아 있다.
const BLOCK_H = 0.07;
const BASE_Y = 0.9;
const START_WIDTH = 0.42;
const DROP_COOLDOWN = 0.25;
const SHOWN = 7;
const WOOD = ['#b47a45', '#c68d54', '#a86f3e'];
const GRAIN = '#8a5a30';
const CAT_SIZE = 0.13;

function resetTower(state) {
  state.tower = [{ x: 0.5, w: START_WIDTH }];
  state.moving = { x: 0.2, w: START_WIDTH, dir: 1 };
}

export default {
  id: 'stack', name: '나무 탑 쌓기', icon: '🪵', color: '#d1a05a', cat: 'mochi', seconds: 30, maxScore: 2400,
  questGoals: [120, 170, 220, 270],
  detail: '좌우로 움직이는 나무 토막을 떨어뜨려 탑을 쌓아요. 정확히 겹치면 보너스!',
  guide: {
    line: '고양이를 태우고 높이높이! 나무 탑 쌓기',
    score: [
      { art: '🪵', big: '+10', text: '쌓을 때마다' },
      { art: '✨', big: '+20', text: '딱 맞게 쌓으면' },
    ],
    keys: [
      { act: '떨어뜨리기', keyboard: ['Space', '클릭'], touch: ['화면 누르기'] },
    ],
    how: [
      ['딱 맞추기', '움직이는 토막을 아래 토막 위에 떨어뜨려요. 삐져나온 만큼 잘려서 점점 좁아져요.'],
      ['빗나가면 와르르', '탑이 무너져서 처음부터 다시 쌓아요. 점수는 그대로!'],
    ],
    end: [['30초 끝!', '점수가 높을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = { score: 0, pace, cooldown: 0, best: 1, pop: null, falls: 0 };
    resetTower(state);
    return state;
  },
  update(state, dt) {
    state.cooldown = Math.max(0, state.cooldown - dt);
    if (state.pop && (state.pop.t -= dt) <= 0) state.pop = null;
    const m = state.moving;
    const speed = (0.45 + Math.min(state.tower.length, 20) * 0.02) * state.pace;
    m.x += m.dir * speed * dt;
    if (m.x + m.w / 2 > 0.98) { m.x = 0.98 - m.w / 2; m.dir = -1; }
    if (m.x - m.w / 2 < 0.02) { m.x = 0.02 + m.w / 2; m.dir = 1; }
  },
  input(state, event) {
    if (event.type === 'key' && event.key !== 'action') return;
    if (state.cooldown > 0) return;
    state.cooldown = DROP_COOLDOWN;
    const top = state.tower[state.tower.length - 1];
    const m = state.moving;
    const left = Math.max(top.x - top.w / 2, m.x - m.w / 2);
    const right = Math.min(top.x + top.w / 2, m.x + m.w / 2);
    if (right - left < 0.02) {
      state.falls += 1;
      state.pop = { text: '와르르!', good: false, t: 0.7 };
      resetTower(state);
      return;
    }
    const perfect = Math.abs(m.x - top.x) < 0.012;
    const w = perfect ? top.w : right - left;
    const x = perfect ? top.x : (left + right) / 2;
    state.tower.push({ x, w });
    state.best = Math.max(state.best, state.tower.length);
    const points = perfect ? 20 : 10;
    state.score += points;
    state.pop = { text: perfect ? `딱 맞았다! +${points}` : `+${points}`, good: true, t: 0.5 };
    state.moving = { x: m.dir > 0 ? 0.02 + w / 2 : 0.98 - w / 2, w, dir: m.dir };
  },
  view(state) {
    const shown = state.tower.slice(-SHOWN);
    const start = state.tower.length - shown.length;
    const y = (i) => BASE_Y - i * BLOCK_H;
    // 나무 토막 하나는 몸통, 나뭇결 두 줄, 양 끝 나이테로 그린다.
    const log = (block, at, index, lit) => [
      { kind: 'box', x: block.x, y: at, w: block.w, h: BLOCK_H * 0.92, color: WOOD[index % WOOD.length], radius: 0.12, opacity: lit ? 1 : 0.95 },
      { kind: 'box', x: block.x, y: at - BLOCK_H * 0.18, w: block.w * 0.82, h: BLOCK_H * 0.07, color: GRAIN, opacity: 0.45 },
      { kind: 'box', x: block.x + block.w * 0.08, y: at + BLOCK_H * 0.2, w: block.w * 0.6, h: BLOCK_H * 0.07, color: GRAIN, opacity: 0.35 },
      { kind: 'box', x: block.x - block.w / 2 + 0.008, y: at, w: 0.012, h: BLOCK_H * 0.7, color: '#e3b27a', radius: 0.5 },
      { kind: 'box', x: block.x + block.w / 2 - 0.008, y: at, w: 0.012, h: BLOCK_H * 0.7, color: '#e3b27a', radius: 0.5 },
    ];
    const top = shown[shown.length - 1];
    // 움직이는 토막은 앉아 있는 고양이 머리 위로 지나간다.
    const hover = y(shown.length - 1) - BLOCK_H * 0.46 - CAT_SIZE - BLOCK_H * 0.7;
    return [
      ...shown.flatMap((block, i) => log(block, y(i), start + i, false)),
      ...log(state.moving, hover, state.tower.length, true),
      // 고양이는 맨 위 토막에 앉아 있다가 탑이 높아지면 한 칸씩 올라간다.
      { kind: 'cat', x: top.x, y: y(shown.length - 1) - BLOCK_H * 0.46 - CAT_SIZE / 2, size: CAT_SIZE },
      { kind: 'text', text: `높이 ${state.tower.length - 1} · 최고 ${state.best - 1}`, x: 0.5, y: 0.08, size: 0.045 },
      ...(state.pop ? [{ kind: 'text', text: state.pop.text, x: 0.5, y: 0.2, size: 0.055, tone: state.pop.good ? 'good' : 'bad' }] : []),
    ];
  },
};
