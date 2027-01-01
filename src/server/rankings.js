import { MAX_NEAR_MISS_BONUS, TURN_HOLD_MS, difficultyFor } from '../game/engine.js';
import { CHURU_NEXT_MS, CHURU_POINTS, CHURU_START_MS, churuFallTime } from '../game/churu.js';
import { LULLABY_MS } from '../game/lullaby.js';

export function timeForDb(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 23).replace('T', ' ');
}

export function validSoloResult(mode, { score, stage, elapsedMs }, serverElapsed) {
  if (!Number.isSafeInteger(score) || score < 0 || score > 2_147_483_647
      || !Number.isSafeInteger(stage) || stage < 1 || serverElapsed < 0) return false;
  if (mode.id === 'treat') {
    const caught = score / CHURU_POINTS;
    return stage === 1 && Number.isInteger(caught)
      && serverElapsed >= CHURU_START_MS + caught * CHURU_NEXT_MS + churuFallTime(caught);
  }
  if (mode.id === 'lullaby') {
    return stage === 1 && score <= 100 && serverElapsed >= (score === 100 ? 2_000 : LULLABY_MS);
  }
  if (mode.seconds && serverElapsed < mode.seconds * 1_000) return false;
  if (mode.targetStage && (stage !== mode.targetStage + 1 || !Number.isSafeInteger(elapsedMs)
      || elapsedMs < 1 || elapsedMs > serverElapsed || elapsedMs > 2_147_483_647)) return false;

  const elapsed = elapsedMs ?? Math.min(serverElapsed, mode.seconds ? mode.seconds * 1_000 + 300 : Infinity);
  const cleared = stage - 1;
  const maxScore = 2 * Math.floor(elapsed / 100) + cleared * MAX_NEAR_MISS_BONUS * (mode.combo ? 4 : 1);
  const minStageTime = difficultyFor(stage).min + TURN_HOLD_MS;
  return cleared <= Math.floor(elapsed / minStageTime) && score <= maxScore;
}

export async function soloBest(db, playerId, nickname, mode) {
  const metric = mode === 'sprint' ? 'MIN(elapsed_ms)' : 'MAX(score)';
  const [record] = await db.all(
    `SELECT ${metric} AS score FROM nickname_games
     WHERE player_id = ? AND nickname = ? AND mode_id = ? AND ended_at IS NOT NULL`,
    playerId, nickname, mode,
  );
  return record.score == null ? null : Number(record.score);
}

export async function listRankings(db, mode, division) {
  const metric = mode.id === 'sprint' ? 'elapsed_ms' : 'score';
  const rows = mode.min == null
    ? await db.all(
      `SELECT id, nickname, ${metric} AS score, ended_at AS endedAt FROM nickname_games
       WHERE mode_id = ? AND ended_at IS NOT NULL AND ${metric} IS NOT NULL
       ORDER BY ${metric} ${mode.id === 'sprint' ? 'ASC' : 'DESC'}, ended_at ASC, id ASC LIMIT 20`, mode.id,
    )
    : await db.all(
      `SELECT entry_id AS id, nickname, score, ended_at AS endedAt FROM party_rankings
       WHERE mode_id = ? AND division = ?
       ORDER BY score DESC, ${mode.teamGoal ? 'duration_ms ASC,' : ''} ended_at ASC, entry_id ASC LIMIT 20`,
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
