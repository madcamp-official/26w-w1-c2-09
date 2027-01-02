// 두 사람이 같은 순서로 나오는 미니게임을 각자 하고 점수를 겨룬다. 게임은 각자 화면에서 돌고 서버는 점수만 받는다.
import { CHURU_NEXT_MS, CHURU_START_MS, fewestTreats } from './churu.js';
import { findSoloMode } from './modes.js';
import { WATER_START_MS, waterScore } from './water.js';

// 조작 안내를 읽을 수 있게 다른 대결보다 조금 길게 센다.
const COUNTDOWN_MS = 5_000;
// 그림을 늦게 받았거나 느린 기기에서 끝까지 하기를 기다려 주는 시간
const GRACE_MS = 6_000;
// 점수를 보낸 시각과 서버 시각이 조금 어긋나도 받아 준다.
const SLACK_MS = 400;

const startDelay = (mode) => mode.arcade ? 0 : mode.group === 'treat' ? CHURU_START_MS : WATER_START_MS;

export function createRaceRound(rules, players, now, seed) {
  const startedAt = now + COUNTDOWN_MS;
  const game = findSoloMode(rules.race);
  return {
    rules, seed, startedAt, result: null,
    players: players.map(({ id, role }) => ({
      id, role, connected: true, survived: true, stopped: '', score: 0, done: false, totalHeldMs: 0,
    })),
    endsAt: startedAt + startDelay(game) + game.seconds * 1_000,
    deadline: startedAt + startDelay(game) + game.seconds * 1_000 + GRACE_MS,
  };
}

export function racePhase(round, now) {
  if (round.result) return 'finished';
  return now < round.startedAt ? 'countdown' : 'playing';
}

// 그 시각까지 나올 수 있는 점수인지 확인한다.
function possible(round, score, now) {
  const game = findSoloMode(round.rules.race);
  const played = Math.min(game.seconds * 1_000, now - round.startedAt - startDelay(game) + SLACK_MS);
  if (!Number.isSafeInteger(score) || score < 0) return false;
  if (score === 0) return true;
  if (played <= 0) return false;
  if (game.arcade) return score <= game.maxScore;
  if (game.group === 'water') return score <= waterScore(played);
  const caught = fewestTreats(score, false);
  return caught !== null && caught <= 1 + played / CHURU_NEXT_MS;
}

export function applyRaceScore(round, player, score, done, now) {
  if (round.result || player.done || !possible(round, score, now)) return false;
  // 미니게임은 실수하면 점수가 깎이기도 하므로 마지막 점수를 쓴다.
  player.score = findSoloMode(round.rules.race).arcade ? score : Math.max(player.score, score);
  if (done && now >= round.endsAt - SLACK_MS) player.done = true;
  return true;
}

export function leaveRace(player) {
  player.survived = false;
  player.stopped = 'left';
}

export function stepRace(round, now) {
  if (round.result || now < round.startedAt) return;
  const active = round.players.filter(({ survived }) => survived);
  const left = active.length < round.players.length;
  if (!left && now < round.deadline && !active.every(({ done }) => done)) return;
  const best = Math.max(...active.map(({ score }) => score));
  round.result = {
    reason: left ? 'left' : 'time', endedAt: now,
    winners: active.filter(({ score }) => score === best).map(({ id }) => id), survivors: [], last: [],
  };
}

// 같은 seed면 두 화면에서 간식과 물방울이 같은 순서로 나온다.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}
