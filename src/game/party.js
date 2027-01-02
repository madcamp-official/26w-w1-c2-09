import { findPartyMode } from './modes.js';
import { canEscape, makeRescue, stepRescue } from './partyRescue.js';
import { STANDOFF, makeStandoff, standoffWarning, stepStandoff } from './partyStandoff.js';
import { CatRest, Stroll } from './walk.js';
import { makeShared, setSharedInput, stepShared, teamScore } from './partyCoop.js';

export const COUNTDOWN_MS = 3_000;
export const CAT_WARNING_MS = 850;
export const CAT_COOLDOWN_MS = 3_600;
const LOOK_MS = 560;
const INPUT_EXPIRY_MS = 950;
const CAT_TURN_INTERVALS = [4_700, 4_200, 5_600, 3_800, 4_500, 3_500];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function touchingCat(hand, cat) {
  const x = (hand.x - cat.x) / 0.105;
  const y = (hand.y - cat.y) / 0.146;
  return x * x + y * y <= 1;
}

export function createRound(mode, players, now) {
  const startedAt = now + COUNTDOWN_MS;
  const rules = findPartyMode(mode);
  const participants = players.map(({ id, role }) => ({
    id, role, connected: true, score: 0, survived: true, eliminatedAt: null, stopped: '',
    hand: null, touching: false, lastTouch: null, heldMs: 0, totalHeldMs: 0,
  }));
  const alone = participants.filter(({ role }) => role === 'sitter').length === 1;
  return {
    rules, players: participants,
    // 집사가 이 시간만큼 쓰다듬으면 바로 이긴다. 집사가 혼자면 손을 떼고 버티기만 해서는 이길 수 없게 한다.
    petGoal: rules.targetPetMs ?? (alone ? rules.duoPetMs : null) ?? null,
    rescue: mode === 'rescue' ? makeRescue(alone) : null,
    coop: mode === 'shared' ? makeShared() : null,
    standoff: mode === 'standoff' ? makeStandoff(startedAt) : null,
    startedAt, deadline: startedAt + rules.seconds * 1_000,
    lastTick: startedAt, cat: { x: 0.5, y: 0.62, direction: 1, walking: false, pose: 'sit' },
    stroll: rules.hasCatPlayer ? null : new Stroll(startedAt), rest: rules.hasCatPlayer ? new CatRest(startedAt) : null,
    destination: { x: 0.5, y: 0.62 },
    turnAt: !rules.hasCatPlayer ? startedAt + CAT_TURN_INTERVALS[0] : null,
    cooldownUntil: startedAt, lookingUntil: startedAt, turns: 0, result: null,
  };
}

export function moveCat(round, x, y, now, allowManual = false) {
  if ((!round.rules.hasCatPlayer && !allowManual) || round.result || now < round.startedAt
    || now < (round.standoff?.treatUntil ?? 0)) return;
  if (!round.rules.hasCatPlayer) {
    round.manualCat = true;
    round.rest ??= new CatRest(now);
  }
  round.destination = { x: clamp(x, 0.15, 0.85), y: clamp(y, 0.38, 0.76) };
}

export function warnCat(round, now) {
  if (!round.rules.hasCatPlayer || round.standoff || round.result || now < round.startedAt || now < round.cooldownUntil) return false;
  round.turnAt = now + CAT_WARNING_MS;
  round.cooldownUntil = round.turnAt + CAT_COOLDOWN_MS;
  return true;
}

export function stopPlayer(round, player, now, reason) {
  if (!player || round.result) return;
  if (!player.survived) {
    if (reason === 'left') player.stopped = 'left';
    return;
  }
  player.survived = false;
  player.eliminatedAt = now;
  player.stopped = reason;
  player.hand = null;
  player.touching = false;
  clearRoundInput(round, player);
}

export function clearRoundInput(round, player) {
  player.hand = null;
  player.touching = false;
  if (round.coop) {
    round.coop.pressAt = null;
    round.coop.waitForRelease = false;
    round.coop.touching = false;
  }
}

export function applyRoundInput(round, player, point, down, now) {
  if (player.role === 'cat') {
    if (down) moveCat(round, point.x, point.y, now);
  } else if (round.coop) {
    setSharedInput(round, player, point, down, now);
  } else player.hand = { ...point, at: now, down };
}

function finishTeam(round, now, reason) {
  round.result = {
    reason, endedAt: now, score: teamScore(round),
    winners: reason === 'target' ? round.players.filter(({ survived }) => survived).map(({ id }) => id) : [],
    survivors: [], last: [],
  };
}

function finish(round, now, reason) {
  const sitters = round.players.filter(({ role }) => role === 'sitter');
  const survivors = sitters.filter(({ survived }) => survived);
  const lastAt = Math.max(...sitters.map(({ eliminatedAt }) => eliminatedAt ?? -Infinity));
  const last = survivors.length ? survivors : sitters.filter(({ eliminatedAt }) => eliminatedAt === lastAt);
  const highScore = Math.max(...sitters.map(({ score }) => Math.floor(score + 0.00001)));
  const cat = round.players.find(({ role }) => role === 'cat');
  const contenders = sitters.filter(({ stopped }) => stopped !== 'left');
  const best = contenders.length ? Math.max(...contenders.map(({ score }) => Math.floor(score + 0.00001))) : highScore;
  const winners = !cat ? contenders.filter(({ score }) => Math.floor(score + 0.00001) === best)
    : round.petGoal ? (reason === 'target' || reason === 'cat-left' ? survivors : [cat])
      : (survivors.length ? survivors : reason === 'caught' ? [cat] : []);
  round.result = {
    reason, endedAt: now, winners: winners.map(({ id }) => id),
    survivors: survivors.map(({ id }) => id), last: last.map(({ id }) => id),
    ...(round.rescue ? { rescues: round.rescue.total } : {}),
    ...(round.petGoal ? { sitter: sitters[0].id, petMs: Math.floor(sitters[0].totalHeldMs), tookMs: Math.round(now - round.startedAt) } : {}),
  };
}

function updateCat(round, at, elapsed) {
  const cat = round.cat;
  const previousX = cat.x;
  const previousY = cat.y;
  if (at < round.lookingUntil) {
    cat.walking = false;
    return;
  }
  const roaming = !round.rules.hasCatPlayer && !round.manualCat;
  if (roaming) {
    round.stroll.advance(at, elapsed, roundPhase(round, at) === 'warning');
    cat.motion = (cat.motion ?? 0) + elapsed * round.stroll.pace;
    const t = cat.motion;
    cat.x = 0.5 + 0.24 * Math.sin(t / 1_350) + 0.075 * Math.sin(t / 570);
    cat.y = 0.61 + 0.05 * Math.sin(t / 1_420);
  } else {
    const dx = round.destination.x - cat.x;
    const dy = round.destination.y - cat.y;
    const distance = Math.hypot(dx, dy);
    const speed = at < (round.standoff?.dashUntil ?? 0) ? STANDOFF.dashSpeed : 1;
    const progress = distance > 0 ? Math.min(1, elapsed * 0.0003 * speed / distance) : 0;
    cat.x += dx * progress;
    cat.y += dy * progress;
  }
  if (Math.abs(cat.x - previousX) > 0.001) cat.direction = Math.sign(cat.x - previousX);
  if (roaming) {
    cat.walking = round.stroll.pace > 0;
    cat.pose = round.stroll.pose;
  } else {
    const pose = round.rest.advance(at, Math.hypot(cat.x - previousX, cat.y - previousY) > 0.0008);
    cat.walking = pose === null;
    cat.pose = pose ?? cat.pose;
  }
}

export function roundPhase(round, now) {
  if (round.result) return 'finished';
  if (now < round.startedAt) return 'countdown';
  if (now < round.lookingUntil) return 'looking';
  if (standoffWarning(round, now) || (round.turnAt !== null && now >= round.turnAt - CAT_WARNING_MS)) return 'warning';
  return 'petting';
}

export function stepRound(round, now) {
  if (round.result || now < round.startedAt) return;
  const at = Math.min(now, round.deadline);
  const elapsed = Math.max(0, Math.min(at - round.lastTick, 125));
  const turning = round.turnAt !== null && at >= round.turnAt;
  const catPlayer = round.players.find(({ role }) => role === 'cat');
  const sitters = round.players.filter(({ role }) => role === 'sitter');
  updateCat(round, at, elapsed);

  const freshHand = (hand) => hand?.down && at - hand.at <= INPUT_EXPIRY_MS;
  const onCat = (hand) => Boolean(freshHand(hand) && touchingCat(hand, round.cat));
  const riskScoring = round.turnAt !== null && at >= round.turnAt - CAT_WARNING_MS;
  const rate = riskScoring ? 20 : 10;
  if (round.coop) stepShared(round, at, elapsed, onCat, turning, rate);

  for (const player of sitters) {
    if (!player.survived) continue;
    player.touching = onCat(player.hand);
    if (round.standoff) {
      const before = round.standoff.lives;
      const out = stepStandoff(round, player, at, elapsed, turning, round.petGoal);
      if (catPlayer) catPlayer.score += before - round.standoff.lives;
      if (out) stopPlayer(round, player, at, 'caught');
      continue;
    }
    if (player.touching && at >= round.lookingUntil) {
      player.score += elapsed * rate / 1_000;
      player.heldMs += elapsed;
      player.totalHeldMs += elapsed;
      player.lastTouch = at;
    }
    if (turning && player.touching) {
      stopPlayer(round, player, round.turnAt, 'caught');
      if (catPlayer) catPlayer.score += 1;
    } else if (turning && player.heldMs >= 1_000 && player.lastTouch !== null && round.turnAt - player.lastTouch <= 300) {
      player.score += 25;
    }
    if (turning) {
      player.heldMs = 0;
      player.lastTouch = null;
    }
  }

  if (turning) {
    round.turns += 1;
    round.lookingUntil = round.turnAt + LOOK_MS;
    round.turnAt = !round.rules.hasCatPlayer
      ? round.turnAt + CAT_TURN_INTERVALS[round.turns % CAT_TURN_INTERVALS.length] : null;
  }
  round.lastTick = at;

  if (round.coop) {
    if (teamScore(round) >= round.rules.teamGoal) finishTeam(round, at, 'target');
    else if (round.coop.lives === 0) finishTeam(round, at, 'caught');
    else if (round.players.some(({ survived }) => !survived)) finishTeam(round, at, 'left');
    else if (now >= round.deadline) finishTeam(round, at, 'time');
    return;
  }

  if (round.rescue) stepRescue(round, at, elapsed, freshHand);

  if (catPlayer && !catPlayer.survived) finish(round, at, 'cat-left');
  else if (sitters.every((player) => !player.survived && !canEscape(round, player))) {
    finish(round, at, sitters.every(({ stopped }) => stopped === 'left') ? 'left' : 'caught');
  } else if (round.petGoal && sitters.some(({ totalHeldMs }) => totalHeldMs >= round.petGoal)) {
    finish(round, at, 'target');
  } else if (round.rules.id === 'duel' && round.deadline === Infinity) {
    const stopped = sitters.find((player) => !player.survived);
    const active = sitters.find((player) => player.survived);
    if (stopped?.stopped === 'left') finish(round, at, 'left');
    else if (stopped && active && Math.floor(active.score + 0.00001) > Math.floor(stopped.score + 0.00001)) {
      finish(round, at, 'caught');
    }
  } else if (now >= round.deadline) finish(round, at, 'time');
}
