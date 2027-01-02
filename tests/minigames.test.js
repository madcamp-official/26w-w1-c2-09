import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ARCADE_GAMES, ARCADE_SOLO_MODES, arcadeFirstGoal, arcadeModeId, findArcadeGame } from '../src/minigames/index.js';
import { STEP, createRng, createRun } from '../src/minigames/runtime.js';
import { validSoloResult } from '../src/server/rankings.js';
import { questLevel } from '../src/game/questLevels.js';
import { SOLO_MODES, RANKED_SOLO_MODES } from '../src/game/modes.js';
import { MODE_GUIDE } from '../src/game/guide.js';
import { COLS as STACK_COLS, ROWS as STACK_ROWS, fits, shapeCells } from '../src/minigames/games/stack.js';

const SPRITE_KINDS = ['emoji', 'text', 'box', 'cat'];
const tap = (x, y) => ({ type: 'tap', x, y });
const key = (name) => ({ type: 'key', key: name });

// 규칙을 아는 봇. 사람보다 훨씬 잘하므로, 봇이 못 채우는 목표는 사람도 못 채운다고 본다.
const BOTS = {
  laser: (s) => tap(s.dot.x, s.dot.y),
  mice: (s) => {
    const i = s.holes.findIndex((mouse) => mouse && !mouse.tiger);
    return i >= 0 && s.lock <= 0 && key(`n${i + 1}`);
  },
  fishing: (s) => s.lock <= 0 && Math.abs(s.needle - s.zone) < s.width * 0.3 && key('action'),
  jump: (s) => s.items.some((item) => item.kind === 'cucumber' && !item.done && item.x - 0.2 > 0 && item.x - 0.2 < 0.13) && key('action'),
  lanes: (s) => {
    const danger = [0, 1, 2].map((lane) => s.items.some((i) => i.kind === 'cucumber' && i.lane === lane && !i.done && i.y > 0.45));
    const fish = s.items.find((i) => i.kind === 'fish' && !i.done && !danger[i.lane]);
    const goal = fish ? fish.lane : danger[s.lane] ? danger.findIndex((d) => !d) : s.lane;
    if (goal < 0 || goal === s.lane) return null;
    return key(goal < s.lane ? 'left' : 'right');
  },
  memory: (s) => {
    if (s.cooldown > 0 || s.hide > 0) return null;
    const open = s.picked.length ? s.cards[s.picked[0]].face : null;
    const index = open
      ? s.cards.findIndex((c, i) => !c.done && !c.open && c.face === open && i !== s.picked[0])
      : s.cards.findIndex((c) => !c.done);
    if (index < 0) return null;
    const x = 0.2 + (index % 4) * 0.2;
    const y = 0.28 + Math.floor(index / 4) * 0.25;
    return tap(x, y);
  },
  simon: (s) => s.phase === 'input' && key(['up', 'right', 'down', 'left'][s.sequence[s.typed]]),
  shell: (s) => s.phase === 'pick' && key(`n${s.order.indexOf(s.cat) + 1}`),
  counting: (s) => s.phase === 'answer' && key(`n${s.options.indexOf(s.count) + 1}`),
  colors: (s) => s.cooldown <= 0 && key(`n${s.options.indexOf(s.answer) + 1}`),
  stack: (s) => stackBot(s),
};

// 나무 블록 맞추기 봇: 블록마다 돌림·칸을 모두 놓아 보고 줄은 많이, 구멍·높이·울퉁불퉁함은 적게 남는 자리를 고른다.
// 키는 누른 다음 칸에서 떼어 자동 반복이 일어나지 않게 한다.
const stackPlan = { id: null, rot: 0, x: 0, release: null };
function stackBot(s) {
  if (stackPlan.release) {
    const release = { type: 'release', key: stackPlan.release };
    stackPlan.release = null;
    return release;
  }
  const p = s.piece;
  if (!p) return null;
  if (stackPlan.id !== p.id) Object.assign(stackPlan, { id: p.id }, bestPlacement(s.board, p.kind));
  const press = (name) => { stackPlan.release = name; return key(name); };
  if (p.rot !== stackPlan.rot) return press('up');
  if (p.x !== stackPlan.x) return press(p.x < stackPlan.x ? 'right' : 'left');
  return press('action');
}

function bestPlacement(board, kind) {
  let best = { score: -Infinity, rot: 0, x: 3 };
  for (let rot = 0; rot < 4; rot++) {
    for (let x = -2; x < STACK_COLS; x++) {
      if (!fits(board, kind, rot, x, 0)) continue;
      let y = 0;
      while (fits(board, kind, rot, x, y + 1)) y++;
      const next = board.map((row) => [...row]);
      for (const [cx, cy] of shapeCells(kind, rot)) if (y + cy >= 0) next[y + cy][x + cx] = kind;
      const kept = next.filter((row) => row.some((cell) => !cell));
      const lines = STACK_ROWS - kept.length;
      const heights = Array.from({ length: STACK_COLS }, (_, c) => {
        const top = kept.findIndex((row) => row[c]);
        return top < 0 ? 0 : kept.length - top;
      });
      let holes = 0;
      for (let c = 0; c < STACK_COLS; c++) {
        let roof = false;
        for (const row of kept) { if (row[c]) roof = true; else if (roof) holes++; }
      }
      const bump = heights.slice(1).reduce((sum, h, i) => sum + Math.abs(h - heights[i]), 0);
      const score = lines * 0.76 - heights.reduce((a, b) => a + b, 0) * 0.51 - holes * 0.36 - bump * 0.18;
      if (score > best.score) best = { score, rot, x };
    }
  }
  return { rot: best.rot, x: best.x };
}

function play(game, { seed = 7, mode, bot = BOTS[game.id], maxSeconds = 600 } = {}) {
  const run = createRun(game, { seed, mode });
  while (!run.finished && run.elapsed < maxSeconds) {
    const move = bot?.(run.state, run);
    if (move) run.send(move);
    run.advance(STEP);
  }
  return run;
}

function checkView(run) {
  for (const sprite of run.view()) {
    assert.ok(SPRITE_KINDS.includes(sprite.kind), `${run.game.id}: 알 수 없는 그림 ${sprite.kind}`);
    assert.ok(Number.isFinite(sprite.x) && Number.isFinite(sprite.y), `${run.game.id}: 좌표가 숫자가 아님`);
    if (sprite.kind === 'box') assert.ok(sprite.w > 0 && sprite.h > 0, `${run.game.id}: 상자 크기`);
    if (sprite.kind === 'emoji' || sprite.kind === 'text') assert.equal(typeof sprite.text, 'string');
  }
}

describe('미니게임 목록', () => {
  test('게임 id와 모드 id가 겹치지 않는다', () => {
    const ids = ARCADE_GAMES.map((game) => game.id);
    assert.equal(new Set(ids).size, ids.length);
    const modeIds = SOLO_MODES.map((mode) => mode.id);
    assert.equal(new Set(modeIds).size, modeIds.length);
  });

  test('모든 게임이 봇과 필수 정보를 갖춘다', () => {
    for (const game of ARCADE_GAMES) {
      for (const field of ['name', 'icon', 'color', 'cat', 'detail']) assert.ok(game[field], `${game.id}.${field}`);
      assert.ok(game.seconds > 0 && Number.isSafeInteger(game.maxScore));
      assert.equal(game.questGoals.length, 4, `${game.id} 퀘스트 목표는 레벨 2~5 네 개`);
      assert.deepEqual([...game.questGoals].sort((a, b) => a - b), game.questGoals, `${game.id} 목표는 점점 커진다`);
      assert.ok(game.guide.how.length > 0);
      assert.ok(BOTS[game.id], `${game.id} 테스트 봇`);
    }
  });

  test('혼자 하기 목록, 랭킹, 게임 방법에 모두 들어간다', () => {
    for (const mode of ARCADE_SOLO_MODES) {
      assert.ok(SOLO_MODES.includes(mode));
      assert.ok(RANKED_SOLO_MODES.includes(mode));
      assert.ok(MODE_GUIDE[mode.id]?.how.length, `${mode.id} 게임 방법`);
      assert.equal(findArcadeGame(mode.id).id, mode.arcade);
    }
  });
});

describe('런타임', () => {
  test('같은 시드는 같은 난수를 만든다', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 20; i++) assert.equal(a(), b());
  });

  test('제한시간이 지나면 끝나고 더는 점수가 오르지 않는다', () => {
    const run = play(ARCADE_GAMES[0], { bot: () => null });
    assert.ok(run.finished);
    assert.ok(Math.abs(run.elapsed - 30) < 0.05);
    run.send(tap(0.5, 0.5));
    run.advance(1);
    assert.ok(Math.abs(run.elapsed - 30) < 0.05);
  });

  test('목표 점수만 있으면 시간 제한 없이 목표를 채울 때 끝난다', () => {
    const game = findArcadeGame('arcade-laser');
    const run = play(game, { mode: { targetScore: 50 } });
    assert.ok(run.finished);
    assert.equal(run.rules.seconds, Infinity);
    assert.ok(run.score >= 50);
  });

  test('점프냥은 짧게 누르면 낮게, 길게 누르면 지금처럼 높이 뛴다', () => {
    const game = findArcadeGame('arcade-jump');
    const apex = (holdSteps) => {
      const run = createRun(game, { seed: 1 });
      run.send(key('action'));
      let top = run.state.y;
      for (let i = 0; i < 90; i++) {
        if (i === holdSteps) run.send({ type: 'release', key: 'action' });
        run.advance(STEP);
        top = Math.min(top, run.state.y);
      }
      return 0.78 - top;
    };
    const full = 1.55 ** 2 / (2 * 3.4);
    assert.ok(Math.abs(apex(999) - full) < 0.02, '오래 누르면 원래 최고 높이');
    assert.ok(apex(3) < apex(999) * 0.5, '짧게 누르면 절반보다 낮게');
    assert.ok(apex(3) < apex(12) && apex(12) < apex(999), '누른 시간만큼 높아짐');
  });

  test('오이 피하기는 시간이 지날수록 오이가 빨리 떨어진다', () => {
    const fall = (at) => {
      const run = createRun(findArcadeGame('arcade-lanes'), { seed: 4 });
      while (run.elapsed < at) run.advance(STEP);
      while (run.state.items.length === 0) run.advance(STEP);
      const item = run.state.items[run.state.items.length - 1];
      const from = item.y;
      for (let i = 0; i < 12; i++) run.advance(STEP);
      return (item.y - from) / (12 * STEP);
    };
    assert.ok(fall(25) > fall(0.5) * 1.6, `처음 ${fall(0.5).toFixed(2)} → 25초 ${fall(25).toFixed(2)}`);
  });

  test('색깔 냥은 글자!면 글자 뜻의 색, 색깔!이면 칠해진 색이 정답이다', () => {
    const game = findArcadeGame('arcade-colors');
    const rules = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      const run = createRun(game, { seed });
      const { rule, word, ink, options } = run.state;
      rules.add(rule);
      assert.notEqual(word, ink, '글자 뜻과 칠해진 색은 늘 다르다');
      assert.ok(options.includes(word) && options.includes(ink));
      const wrong = rule === 'word' ? ink : word;
      run.send(key(`n${options.indexOf(wrong) + 1}`));
      assert.equal(run.score, 0, `${rule}: 반대 색은 오답`);
      run.advance(0.25);
      const next = run.state;
      run.send(key(`n${next.options.indexOf(next.answer) + 1}`));
      assert.ok(run.score > 0, `${next.rule}: 정답이면 점수`);
    }
    assert.deepEqual([...rules].sort(), ['ink', 'word'], '두 규칙이 모두 나온다');
  });

  test('나무 블록 맞추기는 가로줄을 채우면 줄이 사라지고 한 줄에 10점, 5줄이면 마을 퀘스트를 통과한다', () => {
    const game = findArcadeGame('arcade-stack');
    const run = createRun(game, { seed: 3, mode: { targetScore: 50 } });
    const { state } = run;
    // 맨 아래 줄을 한 칸만 비우고 채운 뒤, 세로로 세운 긴 블록을 그 칸에 떨어뜨린다.
    state.board[STACK_ROWS - 1] = Array.from({ length: STACK_COLS }, (_, c) => (c === 4 ? null : 'O'));
    state.piece = { kind: 'I', rot: 1, x: 2, y: 0, id: 99 };
    run.send(key('action'));
    assert.equal(state.lines, 1);
    assert.equal(run.score, 10);
    assert.ok(state.board[STACK_ROWS - 1].filter(Boolean).length < STACK_COLS, '찬 줄은 사라진다');
    assert.equal(arcadeFirstGoal(game), 50);
    const quest = play(game, { seed: 4, mode: { targetScore: 50 } });
    assert.ok(quest.finished && quest.state.lines >= 5 && quest.score >= 50);
  });

  test('떼기 입력은 선언한 게임에만 전달한다', () => {
    const memory = findArcadeGame('arcade-memory');
    const run = createRun(memory, { seed: 2 });
    run.send({ type: 'release', key: 'action' });
    assert.equal(run.state.picked.length, 0);
  });

  test('알 수 없는 입력은 무시한다', () => {
    const run = createRun(ARCADE_GAMES[0], { seed: 3 });
    run.send({ type: 'key', key: 'Escape' });
    run.send({ type: 'tap', x: Number.NaN, y: 0.5 });
    run.send(null);
    assert.equal(run.score, 0);
  });
});

for (const game of ARCADE_GAMES) {
  describe(`${game.name} (${game.id})`, () => {
    test('같은 시드와 입력이면 결과가 같다', () => {
      assert.equal(play(game, { seed: 11 }).score, play(game, { seed: 11 }).score);
    });

    test('잘하는 봇은 점수를 내지만 최고 점수 한도에는 닿지 않는다', () => {
      for (const seed of [1, 2, 3]) {
        const run = play(game, { seed });
        assert.ok(run.finished);
        assert.ok(run.score > 0, `${game.id} 봇 점수 ${run.score}`);
        assert.ok(run.score < game.maxScore, `${game.id} 봇 점수 ${run.score}가 한도 ${game.maxScore}에 닿음`);
        checkView(run);
      }
    });

    test('마을 퀘스트 레벨 목표는 그 레벨 속도에서 채울 수 있다', () => {
      const quest = { mode: arcadeModeId(game), goal: game.questGoals[0], reward: 1 };
      for (let level = 2; level <= 5; level++) {
        const { goal, mode } = questLevel(quest, level);
        assert.equal(goal, game.questGoals[level - 2]);
        const run = play(game, { seed: level, mode: { ...mode, fallScale: mode.speedUp } });
        assert.ok(run.score >= goal, `${game.id} 레벨 ${level}: 봇 ${run.score}점 < 목표 ${goal}점`);
      }
    });

    test('무작위로 마구 눌러도 깨지지 않는다', () => {
      for (const seed of [5, 6, 7, 8]) {
        const rng = createRng(seed * 97);
        const names = ['left', 'right', 'up', 'down', 'action', 'n1', 'n2', 'n3', 'n5', 'n9'];
        const run = play(game, {
          seed,
          bot: () => (rng() < 0.15 ? (rng() < 0.5 ? tap(rng(), rng()) : key(rng.pick(names))) : null),
        });
        assert.ok(run.finished);
        assert.ok(Number.isSafeInteger(run.score) && run.score >= 0 && run.score <= game.maxScore);
        checkView(run);
      }
    });
  });
}

describe('랭킹 서버 검증', () => {
  const mode = ARCADE_SOLO_MODES[0];
  test('제한시간을 채운 한도 안 점수만 받는다', () => {
    assert.equal(validSoloResult(mode, { score: 200, stage: 1 }, 30_500), true);
    assert.equal(validSoloResult(mode, { score: 200, stage: 1 }, 10_000), false, '너무 일찍 끝남');
    assert.equal(validSoloResult(mode, { score: mode.maxScore + 1, stage: 1 }, 30_500), false, '한도 초과');
    assert.equal(validSoloResult(mode, { score: 200, stage: 2 }, 30_500), false, '단계는 1만');
  });
});
