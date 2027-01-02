import { MAX_NEAR_MISS_BONUS, TURN_HOLD_MS, difficultyFor } from '../game/engine.js';
import { CHURU_NEXT_MS, CHURU_START_MS, churuFallTime, fewestTreats } from '../game/churu.js';
import { WATER_START_MS, waterScore, waterStage } from '../game/water.js';

export function timeForDb(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 23).replace('T', ' ');
}

export function validSoloResult(mode, { score, stage }, serverElapsed) {
  if (!Number.isSafeInteger(score) || score < 0 || score > 2_147_483_647
      || !Number.isSafeInteger(stage) || stage < 1 || serverElapsed < 0) return false;
  // 미니게임은 제한시간을 다 채워야 끝나고, 게임마다 정한 최고 점수를 넘을 수 없다.
  if (mode.arcade) return stage === 1 && score <= mode.maxScore && serverElapsed >= mode.seconds * 1_000;
  if (mode.group === 'treat') {
    const caught = fewestTreats(score, !mode.seconds);
    if (stage !== 1 || caught === null) return false;
    if (mode.seconds) {
      return caught <= 1 + mode.seconds * 1_000 / CHURU_NEXT_MS && serverElapsed >= CHURU_START_MS + mode.seconds * 1_000;
    }
    // 먹으면 안 되는 것을 먹으면 다음 간식이 떨어지기 전에도 끝난다.
    return serverElapsed >= CHURU_START_MS + (caught ? (caught - 1) * CHURU_NEXT_MS : churuFallTime(0));
  }
  if (mode.id === 'water-timed') {
    const limit = mode.seconds * 1_000;
    return stage === waterStage(limit, mode.seconds) && score <= waterScore(limit) && serverElapsed >= WATER_START_MS + limit;
  }
  if (mode.id === 'water') {
    // 0.1초에 1점이라 점수로 버틴 시간을 알 수 있다.
    const survived = score * 100;
    return stage === waterStage(survived) && serverElapsed >= WATER_START_MS + survived;
  }
  if (mode.seconds && serverElapsed < mode.seconds * 1_000) return false;

  const elapsed = Math.min(serverElapsed, mode.seconds ? mode.seconds * 1_000 + 300 : Infinity);
  const cleared = stage - 1;
  const maxScore = 2 * Math.floor(elapsed / 100) + cleared * MAX_NEAR_MISS_BONUS;
  const minStageTime = difficultyFor(stage).min + TURN_HOLD_MS;
  return cleared <= Math.floor(elapsed / minStageTime) && score <= maxScore;
}

export async function soloBest(db, playerId, nickname, mode) {
  const [record] = await db.all(
    `SELECT MAX(score) AS score FROM nickname_games
     WHERE player_id = ? AND nickname = ? AND mode_id = ? AND ended_at IS NOT NULL`,
    playerId, nickname, mode,
  );
  return record.score == null ? null : Number(record.score);
}

export async function listRankings(db, mode, division) {
  const rows = mode.min == null
    ? await db.all(
      `SELECT id, nickname, score, ended_at AS endedAt FROM nickname_games
       WHERE mode_id = ? AND ended_at IS NOT NULL AND score IS NOT NULL
       ORDER BY score DESC, ended_at ASC, id ASC LIMIT 20`, mode.id,
    )
    : await db.all(
      `SELECT entry_id AS id, nickname, score, ended_at AS endedAt FROM party_rankings
       WHERE mode_id = ? AND division = ?
       ORDER BY score DESC, ended_at ASC, entry_id ASC LIMIT 20`,
      mode.id, division,
    );
  return rows.map((row, index) => {
    const timestamp = String(row.endedAt).replace(' ', 'T');
    return { ...row, score: Number(row.score), endedAt: timestamp.endsWith('Z') ? timestamp : timestamp + 'Z', rank: index + 1 };
  });
}

export async function savePartyRanking(db, { id, mode, durationMs, entries }) {
  if (!entries.length) return;
  const values = entries.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ');
  const endedAt = timeForDb();
  const parameters = entries.flatMap(({ key, division, name, score }) =>
    [id + ':' + key, mode, division, name, score, durationMs, endedAt]);
  const conflict = db.kind === 'mysql' ? 'ON DUPLICATE KEY UPDATE entry_id = entry_id' : 'ON CONFLICT(entry_id) DO NOTHING';
  await db.run(
    `INSERT INTO party_rankings (entry_id, mode_id, division, nickname, score, duration_ms, ended_at)
     VALUES ${values} ${conflict}`, ...parameters,
  );
}
