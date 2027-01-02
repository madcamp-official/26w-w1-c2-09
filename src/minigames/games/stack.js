// 떨어지는 나무 블록을 돌리고 옮겨 가로줄을 꽉 채우면 그 줄이 사라진다. 한 줄에 10점이라 5줄이면 50점이다.
// 판은 화면 짧은 변 기준(square)으로 그려서 칸이 늘 정사각형이다. 블록이 천장까지 쌓이면 판을 비우고 점수는 그대로 둔다.
export const COLS = 10;
export const ROWS = 20;
export const LINE_POINTS = 10;
const CELL = 0.04;
const BOARD_Y = 0.04;
const SPAWN_DELAY = 0.12;
const LOCK_DELAY = 0.4;
const REPEAT_DELAY = 0.17;
const REPEAT_EVERY = 0.05;
const SOFT_DROP = 0.04;

// 블록 모양. y는 아래로 늘어난다. 돌리면 size×size 상자 안에서 시계 방향으로 돈다.
const SHAPES = {
  I: { size: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
  O: { size: 0, cells: [[1, 0], [2, 0], [1, 1], [2, 1]] },
  T: { size: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  S: { size: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  Z: { size: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  J: { size: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  L: { size: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
};
export const KINDS = Object.keys(SHAPES);
// 블록마다 다른 나뭇결 색(참나무, 호두나무, 벚나무, 자작나무, 단풍나무, 물푸레나무, 소나무)
const WOOD = { I: '#c9955a', O: '#e2c48f', T: '#b5603f', S: '#9fb36a', Z: '#d4784a', J: '#8a5a34', L: '#d4a05e' };

export function shapeCells(kind, rot) {
  const { size, cells } = SHAPES[kind];
  let out = cells;
  for (let i = 0; i < (size ? rot % 4 : 0); i++) out = out.map(([x, y]) => [size - 1 - y, x]);
  return out;
}

export function fits(board, kind, rot, x, y) {
  return shapeCells(kind, rot).every(([cx, cy]) => {
    const col = x + cx;
    const row = y + cy;
    return col >= 0 && col < COLS && row < ROWS && (row < 0 || !board[row][col]);
  });
}

const emptyBoard = () => Array.from({ length: ROWS }, () => Array(COLS).fill(null));

// 일곱 모양을 한 봉지씩 섞어 꺼내서 같은 모양만 오래 안 나오게 한다.
function nextKind(state, rng) {
  if (!state.bag.length) state.bag = rng.shuffle(KINDS);
  return state.bag.pop();
}

function spawn(state, rng) {
  const kind = state.next;
  state.next = nextKind(state, rng);
  state.spawned += 1;
  state.piece = { kind, rot: 0, x: 3, y: kind === 'I' ? -1 : 0, id: state.spawned };
  state.lockTimer = 0;
  state.fallTimer = 0;
  if (!fits(state.board, kind, 0, state.piece.x, state.piece.y)) {
    // 천장까지 찼다. 판을 비우고 다시 쌓는다. 지운 줄과 점수는 그대로다.
    state.board = emptyBoard();
    state.resets += 1;
    state.pop = { text: '와르르! 다시 쌓아요', good: false, t: 1 };
  }
}

function move(state, dx) {
  const p = state.piece;
  if (!p || !fits(state.board, p.kind, p.rot, p.x + dx, p.y)) return false;
  p.x += dx;
  state.lockTimer = 0;
  return true;
}

function rotate(state) {
  const p = state.piece;
  if (!p || p.kind === 'O') return;
  const rot = (p.rot + 1) % 4;
  // 벽이나 블록에 막히면 옆으로 조금 비켜서 돌린다.
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]]) {
    if (fits(state.board, p.kind, rot, p.x + dx, p.y + dy)) {
      Object.assign(p, { rot, x: p.x + dx, y: p.y + dy });
      state.lockTimer = 0;
      return;
    }
  }
}

function lock(state) {
  const p = state.piece;
  for (const [cx, cy] of shapeCells(p.kind, p.rot)) {
    if (p.y + cy >= 0) state.board[p.y + cy][p.x + cx] = p.kind;
  }
  const kept = state.board.filter((row) => row.some((cell) => !cell));
  const cleared = ROWS - kept.length;
  if (cleared) {
    state.board = [...Array.from({ length: cleared }, () => Array(COLS).fill(null)), ...kept];
    state.lines += cleared;
    state.score += cleared * LINE_POINTS;
    state.pop = { text: cleared > 1 ? `${cleared}줄 한꺼번에! +${cleared * LINE_POINTS}` : `한 줄! +${LINE_POINTS}`, good: true, t: 0.7 };
  }
  state.piece = null;
  state.wait = SPAWN_DELAY;
}

function dropDistance(state) {
  const p = state.piece;
  let d = 0;
  while (fits(state.board, p.kind, p.rot, p.x, p.y + d + 1)) d++;
  return d;
}

// 화면을 누를 때 쓰는 버튼. 판 바깥 아래 양쪽 구석에 둔다(화면 비율 좌표).
const BUTTONS = [
  { key: 'left', label: '◀', x: 0.09, y: 0.86 },
  { key: 'right', label: '▶', x: 0.21, y: 0.86 },
  { key: 'up', label: '⟳', x: 0.79, y: 0.86 },
  { key: 'action', label: '⤓', x: 0.91, y: 0.86 },
];
const BUTTON_W = 0.1;
const BUTTON_H = 0.13;

function press(state, key) {
  if (key === 'left' || key === 'right') {
    move(state, key === 'left' ? -1 : 1);
    state.held[key] = REPEAT_DELAY;
  } else if (key === 'down') state.held.down = 0;
  else if (key === 'up') rotate(state);
  else if (key === 'action' && state.piece) {
    state.piece.y += dropDistance(state);
    lock(state);
  }
}

export default {
  id: 'stack', name: '나무 블록 맞추기', icon: '🪵', color: '#d1a05a', cat: 'mochi', seconds: 30, maxScore: 1500,
  // 마을 오락실 1레벨은 시간 제한 없이 5줄. 레벨 2~5는 30초 안에 3·4·5·6줄.
  firstGoal: 50,
  questGoals: [30, 40, 50, 60],
  release: true,
  detail: '떨어지는 나무 블록을 돌리고 옮겨 가로줄을 꽉 채우면 줄이 사라져요. 5줄을 지우면 통과!',
  guide: {
    line: '빈틈없이 착착! 가로줄을 채워 나무 블록을 지워요',
    score: [
      { art: '🪵', big: `+${LINE_POINTS}`, text: '한 줄 지울 때마다' },
      { art: '🏁', big: '5줄', text: '지우면 마을 퀘스트 통과' },
    ],
    keys: [
      { act: '옮기기', keyboard: ['←', '→'], touch: ['◀ ▶ 버튼'] },
      { act: '돌리기', keyboard: ['↑'], touch: ['⟳ 버튼'] },
      { act: '빨리 내리기', keyboard: ['↓'], touch: [] },
      { act: '바로 떨어뜨리기', keyboard: ['Space'], touch: ['⤓ 버튼'] },
    ],
    how: [
      ['줄 채우기', '가로 한 줄을 빈칸 없이 채우면 그 줄이 사라지고 10점을 받아요.'],
      ['미리 보기', '오른쪽 위에 다음 블록이 보여요. 흐린 그림자가 떨어질 자리예요.'],
      ['꼭대기까지 차면', '와르르 판을 비우고 다시 쌓아요. 지운 줄과 점수는 그대로!'],
    ],
    end: [['30초 끝!', '지운 줄이 많을수록 랭킹도 쑥쑥 올라가요.']],
  },
  init(rng, { pace }) {
    const state = {
      score: 0, pace, lines: 0, resets: 0, spawned: 0, board: emptyBoard(), bag: [], next: null, piece: null,
      wait: 0, fallTimer: 0, lockTimer: 0, held: { left: null, right: null, down: null }, pop: null,
    };
    state.next = nextKind(state, rng);
    spawn(state, rng);
    return state;
  },
  update(state, dt, rng) {
    if (state.pop && (state.pop.t -= dt) <= 0) state.pop = null;
    if (!state.piece) {
      state.wait -= dt;
      if (state.wait <= 0) spawn(state, rng);
      return;
    }
    // 누르고 있는 방향키는 잠깐 뒤부터 빠르게 되풀이한다.
    for (const key of ['left', 'right']) {
      if (state.held[key] === null) continue;
      state.held[key] -= dt;
      while (state.held[key] <= 0) {
        move(state, key === 'left' ? -1 : 1);
        state.held[key] += REPEAT_EVERY;
      }
    }
    const interval = state.held.down !== null ? SOFT_DROP : Math.max(0.1, 0.75 - state.lines * 0.03) / state.pace;
    state.fallTimer += dt;
    while (state.fallTimer >= interval && state.piece) {
      state.fallTimer -= interval;
      const p = state.piece;
      if (fits(state.board, p.kind, p.rot, p.x, p.y + 1)) {
        p.y += 1;
        state.lockTimer = 0;
      } else break;
    }
    const p = state.piece;
    if (p && !fits(state.board, p.kind, p.rot, p.x, p.y + 1)) {
      state.lockTimer += dt;
      if (state.lockTimer >= LOCK_DELAY) lock(state);
    }
  },
  input(state, event) {
    if (event.type === 'release') {
      if (event.key in state.held) state.held[event.key] = null;
      if (event.key === 'tap') state.held = { left: null, right: null, down: null };
      return;
    }
    if (event.type === 'key') {
      if (['left', 'right', 'up', 'down', 'action'].includes(event.key)) press(state, event.key);
      return;
    }
    const button = BUTTONS.find((b) => Math.abs(event.x - b.x) <= BUTTON_W / 2 && Math.abs(event.y - b.y) <= BUTTON_H / 2);
    press(state, button ? button.key : 'up');
  },
  view(state) {
    // square 그림의 (x, y)는 판 가운데에서 짧은 변 비율만큼 떨어진 자리다.
    const at = (col, row) => ({ x: (col - (COLS - 1) / 2) * CELL, y: BOARD_Y + (row - (ROWS - 1) / 2) * CELL });
    const block = (col, row, kind, opacity = 1) => {
      const { x, y } = at(col, row);
      return [
        { kind: 'box', square: true, x, y, w: CELL * 0.94, h: CELL * 0.94, color: WOOD[kind], radius: 0.12, opacity },
        { kind: 'box', square: true, x, y: y - CELL * 0.18, w: CELL * 0.62, h: CELL * 0.1, color: '#fff3dc', opacity: 0.35 * opacity },
        { kind: 'box', square: true, x, y: y + CELL * 0.16, w: CELL * 0.5, h: CELL * 0.08, color: '#6b4526', opacity: 0.3 * opacity },
      ];
    };
    const sprites = [
      { kind: 'box', square: true, x: 0, y: BOARD_Y, w: COLS * CELL + 0.024, h: ROWS * CELL + 0.024, color: '#6b4526', radius: 0.03 },
      { kind: 'box', square: true, x: 0, y: BOARD_Y, w: COLS * CELL, h: ROWS * CELL, color: '#2f2a24', opacity: 0.92 },
    ];
    state.board.forEach((row, r) => row.forEach((kind, c) => { if (kind) sprites.push(...block(c, r, kind)); }));
    const p = state.piece;
    if (p) {
      const ghost = dropDistance(state);
      for (const [cx, cy] of shapeCells(p.kind, p.rot)) {
        if (p.y + cy + ghost >= 0) sprites.push(...block(p.x + cx, p.y + cy + ghost, p.kind, 0.22));
      }
      for (const [cx, cy] of shapeCells(p.kind, p.rot)) {
        if (p.y + cy >= 0) sprites.push(...block(p.x + cx, p.y + cy, p.kind));
      }
    }
    // 다음 블록은 판 오른쪽 위에 작게 보여 준다.
    const right = (COLS / 2) * CELL + 0.09;
    const top = BOARD_Y - (ROWS / 2) * CELL;
    sprites.push({ kind: 'text', square: true, text: '다음', x: right, y: top + 0.02, size: 0.032 });
    for (const [cx, cy] of shapeCells(state.next, 0)) {
      sprites.push({ kind: 'box', square: true, x: right + (cx - 1.5) * CELL * 0.7, y: top + 0.08 + cy * CELL * 0.7,
        w: CELL * 0.66, h: CELL * 0.66, color: WOOD[state.next], radius: 0.12 });
    }
    // 고양이는 판 왼쪽 아래에 앉아 구경한다.
    sprites.push({ kind: 'cat', square: true, x: -(COLS / 2) * CELL - 0.09, y: BOARD_Y + (ROWS / 2) * CELL - 0.07, size: 0.14 });
    sprites.push({ kind: 'text', text: `지운 줄 ${state.lines}`, x: 0.5, y: 0.065, size: 0.045 });
    if (state.pop) sprites.push({ kind: 'text', square: true, text: state.pop.text, x: 0, y: -0.12, size: 0.05, tone: state.pop.good ? 'good' : 'bad' });
    for (const button of BUTTONS) {
      sprites.push({ kind: 'box', x: button.x, y: button.y, w: BUTTON_W, h: BUTTON_H, color: '#fff3dc', radius: 0.25, opacity: 0.85 });
      sprites.push({ kind: 'text', text: button.label, x: button.x, y: button.y, size: 0.06, color: '#5a3a22' });
    }
    return sprites;
  },
};
