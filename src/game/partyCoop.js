const TURN_LIMIT_MS = 8_000;
const RECEIVE_MS = 2_500;
const MIN_RELAY_PET_MS = 1_000;

export function makeCoop(mode, players, startedAt) {
  if (mode === 'relay') {
    return { active: players[0].id, turnUntil: startedAt + TURN_LIMIT_MS, receiveUntil: 0,
      petMs: 0, streak: 0, passes: 0, bestStreak: 0, missed: 0 };
  }
  if (mode === 'shared') {
    return { aim: { x: 0.5, y: 0.62 }, pressAt: null, waitForRelease: false, touching: false, lives: 3, score: 0, heldMs: 0, lastTouch: null };
  }
  return null;
}

function nextRunner(round, at, safe) {
  const relay = round.coop;
  const index = round.players.findIndex(({ id }) => id === relay.active);
  const order = [...round.players.slice(index + 1), ...round.players.slice(0, index + 1)];
  const next = order.find(({ survived }) => survived);
  relay.active = next?.id ?? null;
  relay.turnUntil = at + TURN_LIMIT_MS;
  relay.receiveUntil = safe && next ? at + RECEIVE_MS : 0;
  relay.petMs = 0;
  if (!safe) {
    relay.missed += 1;
    relay.streak = 0;
  }
  for (const player of round.players) {
    player.hand = null;
    player.touching = false;
  }
}

export function relayMultiplier(relay) {
  return Math.min(3, 1 + relay.streak * 0.5);
}

export function passRelay(round, player, at) {
  const relay = round.coop;
  if (round.rules.id !== 'relay' || round.result || at < round.startedAt || !player?.survived
      || player.id !== relay.active || relay.petMs < MIN_RELAY_PET_MS || player.hand?.down
      || at >= relay.turnUntil || !round.players.some(({ id, survived }) => id !== player.id && survived)) return false;
  nextRunner(round, at, true);
  return true;
}

export function setCoopInput(round, player, point, down, now) {
  if (round.rules.id === 'relay') {
    if (player.id === round.coop.active) player.hand = { ...point, down, at: now };
  } else if (player.role === 'guide') {
    if (down) round.coop.aim = point;
  } else {
    if (!down) round.coop.waitForRelease = false;
    round.coop.pressAt = down && !round.coop.waitForRelease ? now : null;
  }
}

export function stepRelay(round, at, elapsed, onCat, turning, rate) {
  const relay = round.coop;
  const active = round.players.find(({ id }) => id === relay.active);
  if (!active?.survived || at >= relay.turnUntil) {
    if (relay.active !== null) nextRunner(round, at, false);
    return;
  }
  if (relay.receiveUntil && at >= relay.receiveUntil) {
    relay.receiveUntil = 0;
    relay.streak = 0;
    relay.missed += 1;
  }
  active.touching = onCat(active.hand);
  if (active.touching && at >= round.lookingUntil) {
    if (relay.receiveUntil) {
      relay.receiveUntil = 0;
      relay.passes += 1;
      relay.streak += 1;
      relay.bestStreak = Math.max(relay.bestStreak, relay.streak);
    }
    relay.petMs += elapsed;
    active.score += elapsed * rate * relayMultiplier(relay) / 1_000;
    active.totalHeldMs += elapsed;
  }
  if (turning && active.touching) nextRunner(round, at, false);
}

export function stepShared(round, at, elapsed, onCat, turning, rate) {
  const shared = round.coop;
  const { aim, pressAt } = shared;
  shared.touching = pressAt !== null && onCat({ ...aim, down: true, at: pressAt });
  if (shared.touching && at >= round.lookingUntil) {
    shared.score += elapsed * rate / 1_000;
    shared.heldMs += elapsed;
    shared.lastTouch = at;
  }
  if (!turning) return;
  if (shared.touching) {
    shared.lives -= 1;
    shared.pressAt = null;
    shared.waitForRelease = true;
    shared.touching = false;
  } else if (shared.heldMs >= 1_000 && shared.lastTouch !== null && round.turnAt - shared.lastTouch <= 300) {
    shared.score += 25;
  }
  shared.heldMs = 0;
  shared.lastTouch = null;
}

export function teamScore(round) {
  return Math.floor((round.rules.id === 'shared'
    ? round.coop.score : round.players.reduce((sum, { score }) => sum + score, 0)) + 0.00001);
}
