// 미니게임 공용 런타임. 게임 규칙은 순수 함수로만 쓰고, 시간·점수 한도·난수는 여기서 맡는다.
// React 화면(ArcadeGame.jsx)과 Node 테스트가 같은 런타임으로 게임을 돌린다.
//
// 게임 정의가 지킬 약속
//   id, name, icon, color, cat, detail, guide    목록과 게임 방법에 쓰는 정보
//   seconds                                       기본 제한시간(초)
//   maxScore                                      제한시간 안에 낼 수 있는 최고 점수. 서버 랭킹 검증에 쓴다.
//   drag                                          true면 누른 채 끄는 동안에도 tap 입력을 계속 받는다.
//   release                                       true면 키나 화면에서 손을 뗄 때 { type: 'release', key }도 받는다(화면은 key가 'tap').
//   questGoals                                    마을 퀘스트 레벨 2~5의 목표 점수
//   init(rng, options) → state                    state.score를 0으로 시작한다. options.pace가 1보다 크면 더 어렵게.
//   update(state, dt, rng)                        dt초만큼 게임을 진행한다.
//   input(state, event, rng)                      { type: 'tap', x, y }(0~1 좌표) 또는 { type: 'key', key }
//   view(state) → Sprite[]                        화면에 그릴 것. 좌표와 크기는 판의 0~1 비율이다.
//
// Sprite: { kind: 'emoji' | 'text' | 'box' | 'cat', x, y, size?, w?, h?, text?, color?, tone?, opacity?, angle?, square? }
//   emoji·text·cat은 (x, y)가 가운데이고 size는 판 짧은 변에 대한 비율, box는 (x, y)가 가운데인 w×h 상자다.
//   square가 참이면 (x, y)와 w·h를 판 가운데 기준 짧은 변 비율로 읽는다. 정사각형 칸을 그릴 때 쓴다.

export const STEP = 1 / 60;
export const KEYS = ['left', 'right', 'up', 'down', 'action', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9'];

export function createRng(seed = 1) {
  let value = seed >>> 0 || 1;
  // mulberry32
  const next = () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (min, max) => min + next() * (max - min);
  next.int = (min, max) => Math.floor(next.range(min, max + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.shuffle = (list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  return next;
}

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const inBox = (point, box) => Math.abs(point.x - box.x) <= box.w / 2 && Math.abs(point.y - box.y) <= box.h / 2;
export const near = (point, target, radius) => Math.hypot(point.x - target.x, point.y - target.y) <= radius;

// mode.seconds가 없고 targetScore만 있으면(마을 퀘스트 1레벨) 목표를 채울 때까지 시간제한 없이 한다.
export function runRules(game, mode = {}) {
  const untimed = mode.seconds === undefined && Number.isFinite(mode.targetScore);
  return {
    seconds: untimed ? Infinity : (mode.seconds ?? game.seconds),
    targetScore: Number.isFinite(mode.targetScore) ? mode.targetScore : Infinity,
    // 마을 퀘스트 레벨은 fallScale을 0.9씩 줄여 어렵게 만든다. 미니게임에서는 빨라지는 배율로 바꾼다.
    pace: 1 / clamp(mode.fallScale ?? 1, 0.3, 3),
  };
}

export function createRun(game, { seed = Date.now(), mode } = {}) {
  const rng = createRng(seed);
  const rules = runRules(game, mode);
  const state = game.init(rng, { pace: rules.pace });
  let carry = 0;
  const run = {
    game, rng, rules, state, elapsed: 0, finished: false,
    get score() { return clamp(Math.round(state.score) || 0, 0, game.maxScore); },
    get timeLeft() { return Math.max(0, rules.seconds - run.elapsed); },
    advance(seconds) {
      if (run.finished) return;
      carry += Math.min(seconds, 0.25);
      while (carry >= STEP && !run.finished) {
        carry -= STEP;
        run.elapsed += STEP;
        game.update(state, STEP, rng);
        run.check();
      }
    },
    send(event) {
      if (run.finished || !event) return;
      if (event.type === 'key' && !KEYS.includes(event.key)) return;
      if (event.type === 'release' && !(game.release && (KEYS.includes(event.key) || event.key === 'tap'))) return;
      if (!['key', 'tap', 'release'].includes(event.type)) return;
      if (event.type === 'tap' && !(Number.isFinite(event.x) && Number.isFinite(event.y))) return;
      game.input(state, event, rng);
      run.check();
    },
    check() {
      state.score = clamp(state.score || 0, 0, game.maxScore);
      if (run.elapsed >= rules.seconds || run.score >= rules.targetScore || state.over) run.finished = true;
    },
    view: () => game.view(state),
  };
  return run;
}
