import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { PARK_GAMES, findPartyMode, findSoloMode } from '../src/game/modes.js';
import { applyRaceScore, createRaceRound, stepRace } from '../src/game/partyRace.js';

const duels = PARK_GAMES.filter(({ race }) => race && findSoloMode(race).arcade);
const start = (mode) => createRaceRound(findPartyMode(mode.id), [{ id: 'a', role: 'sitter' }, { id: 'b', role: 'sitter' }], 0, 7);

describe('마을 미니게임 대결', () => {
  test('신청할 수 있는 게임은 id가 겹치지 않고 모두 두 명이 한다', () => {
    assert.equal(new Set(PARK_GAMES.map(({ id }) => id)).size, PARK_GAMES.length);
    for (const { id, min, max } of PARK_GAMES) assert.deepEqual([findPartyMode(id)?.id, min, max], [id, 2, 2]);
    assert.ok(duels.length >= 5);
  });

  test('깎인 점수도 반영하고, 둘 다 끝나면 높은 쪽이 이긴다', () => {
    for (const mode of duels) {
      const round = start(mode);
      const [a, b] = round.players;
      const now = round.startedAt + 5_000;
      assert.ok(applyRaceScore(round, a, 40, false, now));
      assert.ok(applyRaceScore(round, a, 30, false, now));
      assert.equal(a.score, 30, mode.id);
      assert.ok(!applyRaceScore(round, b, findSoloMode(mode.race).maxScore + 1, false, now), '최고 점수보다 높으면 거절');
      applyRaceScore(round, b, 50, true, now);
      assert.equal(b.done, false, '시간이 남았으면 끝나지 않는다');
      applyRaceScore(round, a, 30, true, round.endsAt);
      applyRaceScore(round, b, 50, true, round.endsAt);
      stepRace(round, round.endsAt);
      assert.deepEqual(round.result.winners, ['b']);
    }
  });

  test('시작하기 전에는 점수를 받지 않는다', () => {
    const round = start(duels[0]);
    assert.ok(!applyRaceScore(round, round.players[0], 10, false, round.startedAt - 1_000));
  });
});
