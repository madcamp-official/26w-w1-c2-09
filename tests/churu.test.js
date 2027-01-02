import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ChuruGame, MAX_JUNK, SICK_MS } from '../src/game/churu.js';
import { seededRandom } from '../src/game/partyRace.js';
import { validSoloResult } from '../src/server/rankings.js';
import { findSoloMode } from '../src/game/modes.js';

const WIDTH = 900;
const HEIGHT = 560;
const CAT = 99;

// 간식만 쫓고, avoid면 먹으면 안 되는 것이 가까울 때 비켜 가는 봇
function play(mode, seed, { avoid, limit = 90_000, width = WIDTH, height = HEIGHT, catWidth = CAT, onFrame } = {}) {
  const game = new ChuruGame({ ...mode, random: seededRandom(seed) });
  const cat = { x: 0.5, y: 0.7 };
  game.start(0);
  let now = 0;
  let state = game.snapshot(now, cat, width, height, catWidth);
  while (!state.result && now < limit) {
    now += 16;
    const target = state.packet ?? { x: cat.x };
    const step = Math.sign(target.x - cat.x) * Math.min(Math.abs(target.x - cat.x), 0.9 * 0.016);
    const near = (x) => state.junk.some((item) => Math.abs(item.x - x) * width < catWidth * 0.32 + 42
      && Math.abs(item.y - cat.y) * height < catWidth * 0.26 + 66);
    if (!avoid || !near(cat.x + step)) cat.x += step;
    else if (near(cat.x)) cat.x -= step;
    state = game.snapshot(now, cat, width, height, catWidth);
    onFrame?.(state, now);
  }
  return { state, now };
}

describe('츄르 먹기', () => {
  test('먹으면 안 되는 것이 떨어지고, 간식 바로 위로는 떨어지지 않는다', () => {
    const names = new Set();
    for (let seed = 1; seed <= 20; seed += 1) {
      play(findSoloMode('treat-timed'), seed, { onFrame: ({ junk }) => {
        assert.ok(junk.length <= MAX_JUNK);
        junk.forEach(({ name, x }) => { names.add(name); assert.ok(x > 0.1 && x < 0.9); });
      } });
    }
    assert.ok(names.size >= 5, [...names].join());
  });

  test('끝까지 모드는 먹는 순간 끝나고, 그 점수도 랭킹에 저장할 수 있다', () => {
    const mode = findSoloMode('treat');
    const results = Array.from({ length: 60 }, (_, seed) => play(mode, seed + 1));
    const junk = results.filter(({ state }) => state.result?.reason === 'junk');
    assert.ok(junk.length > 0);
    for (const { state, now } of results) {
      if (!state.result) continue;
      assert.ok(validSoloResult(mode, { score: state.result.score, stage: 1 }, now), `${state.result.score}점 ${now}ms`);
    }
    assert.ok(junk.every(({ state }) => state.result.junk));
  });

  test('30초 모드는 끝나지 않고 2초 동안 간식을 못 먹는다', () => {
    const mode = findSoloMode('treat-timed');
    let sickRuns = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      let sickAt = null;
      let score = 0;
      const { state, now } = play(mode, seed, { onFrame: (frame, at) => {
        if (frame.sick && sickAt === null) { sickAt = at; score = frame.score; }
        if (frame.sick) assert.equal(frame.score, score);
        else if (sickAt !== null) { assert.ok(at - sickAt >= SICK_MS - 16); sickRuns += 1; sickAt = null; }
      } });
      assert.equal(state.result.reason, 'time');
      assert.ok(validSoloResult(mode, { score: state.result.score, stage: 1 }, now));
    }
    assert.ok(sickRuns > 0);
  });

  test('대결하는 두 화면에는 같은 것이 떨어진다', () => {
    const seen = [1, 2].map(() => {
      const list = [];
      play(findSoloMode('treat-timed'), 7, { onFrame: ({ junk }) => junk.forEach(({ id, name, x }) => {
        if (!list.some((item) => item.id === id)) list.push({ id, name, x });
      }) });
      return list;
    });
    assert.ok(seen[0].length > 3);
    assert.deepEqual(seen[0], seen[1]);
  });

  test('피하면서 받으면 마을 퀘스트 목표도 채울 수 있다', () => {
    for (const [label, width, height, catWidth] of [['노트북', 900, 560, 99], ['휴대폰', 390, 520, 66]]) {
      const scores = Array.from({ length: 30 }, (_, seed) => play({ seconds: 30, fallScale: 0.65 }, seed + 1, { avoid: true, width, height, catWidth }).state.score);
      const average = scores.reduce((sum, score) => sum + score) / scores.length;
      console.log(`${label} 평균 ${Math.round(average)}점, 최고 ${Math.max(...scores)}점`);
      assert.ok(Math.max(...scores) >= 460, `${label} 최고 ${Math.max(...scores)}점`);
    }
  });
});
