import { COUNTDOWN_MS } from './party.js';

const INPUT_MS = 300;
const LOAD_TIMEOUT_MS = 90_000;
const TAG_RANGE = 1.2;
const DEGREES = 180 / Math.PI;
const SPRINT_MULTIPLIER = 1.5;
const SPRINT_MS = 3_000;
const RECOVER_MS = 6_000;

// Floor and furniture collider footprints from ChaseRoom.cs, on Unity's X/Z plane.
const furniture = [
  [6.475, 8.665, 10.825, 9.915], // Sofa
  [5.025, 5.26, 7.575, 6.44], // Coffee table
  [0, 5.47, .72, 7.77], // Bookcase
];

export function createChaseRound(rules, players, now) {
  return {
    rules, players: players.map(({ id, role }) => ({
      id, role, connected: true, survived: true, totalHeldMs: 0, yaw: 0, stamina: 1,
      x: role === 'cat' ? 6.65 : 5.35,
      z: role === 'cat' ? 4.7 : 1.8,
    })),
    ready: new Set(), loadDeadline: now + LOAD_TIMEOUT_MS, startedAt: null,
    deadline: null, lastTick: null, reachable: false, result: null,
  };
}

export function chasePhase(round, now) {
  if (round.result) return 'finished';
  if (round.startedAt === null) return 'loading';
  return now < round.startedAt ? 'countdown' : 'playing';
}

export function readyChasePlayer(round, id, now) {
  round.ready.add(id);
  if (round.startedAt !== null || !round.players.every((player) => player.connected && round.ready.has(player.id))) return;
  round.startedAt = round.lastTick = now + COUNTDOWN_MS;
  round.deadline = round.startedAt + round.rules.seconds * 1_000;
}

export function chaseSnapshot(round) {
  const actor = ({ x, z, yaw, stamina }) => ({ x, z, yaw, stamina });
  return {
    sitter: actor(round.players.find(({ role }) => role === 'sitter')),
    cat: actor(round.players.find(({ role }) => role === 'cat')),
    reachable: round.reachable,
  };
}

export function chaseRoundResult(round) {
  const cat = round.players.find(({ role }) => role === 'cat');
  const sitter = round.players.find(({ role }) => role === 'sitter');
  const { winner, caughtMs, reason } = round.result;
  return {
    catId: cat.id, sitterId: sitter.id, caughtMs: caughtMs ?? null, reason,
    winnerId: winner === 'cat' ? cat.id : winner === 'sitter' ? sitter.id : null,
  };
}

export function chaseMatchWinner(first, second) {
  const firstTime = first.caughtMs ?? Infinity;
  const secondTime = second.caughtMs ?? Infinity;
  if (firstTime === secondTime) return null;
  return firstTime < secondTime ? first.sitterId : second.sitterId;
}

function canStand(x, z, radius) {
  return !furniture.some(([left, near, right, far]) =>
    x > left - radius && x < right + radius && z > near - radius && z < far + radius);
}

function move(actor, input, moveMs) {
  const { x, z } = input;
  if (x === 0 && z === 0) return;
  const cat = actor.role === 'cat';
  const sprintMs = input.sprint ? Math.min(moveMs, actor.stamina * SPRINT_MS) : 0;
  actor.stamina = Math.max(0, actor.stamina - sprintMs / SPRINT_MS);
  const travel = (cat ? 3.15 : 3.5) * (moveMs + sprintMs * (SPRINT_MULTIPLIER - 1))
    / (1_000 * Math.max(1, Math.hypot(x, z)));
  const radius = cat ? .22 : .28;
  const nextX = Math.max(radius, Math.min(12 - radius, actor.x + x * travel));
  if (canStand(nextX, actor.z, radius)) actor.x = nextX;
  const nextZ = Math.max(radius, Math.min(10 - radius, actor.z + z * travel));
  if (canStand(actor.x, nextZ, radius)) actor.z = nextZ;
  actor.yaw = Math.atan2(x, z) * DEGREES;
}

function canReach(sitter, cat) {
  const dx = cat.x - sitter.x;
  const dz = cat.z - sitter.z;
  if (Math.hypot(dx, dz) > TAG_RANGE) return false;
  // A slab intersection rejects tags through furniture even when both actors are close.
  return !furniture.some(([left, near, right, far]) => {
    if ((dx === 0 && (sitter.x < left || sitter.x > right))
      || (dz === 0 && (sitter.z < near || sitter.z > far))) return false;
    const a = dx === 0 ? -Infinity : (left - sitter.x) / dx;
    const b = dx === 0 ? Infinity : (right - sitter.x) / dx;
    const c = dz === 0 ? -Infinity : (near - sitter.z) / dz;
    const d = dz === 0 ? Infinity : (far - sitter.z) / dz;
    return Math.max(0, Math.min(a, b), Math.min(c, d)) <= Math.min(1, Math.max(a, b), Math.max(c, d));
  });
}

export function applyChaseInput(round, player, { x, z, down, sprint = false }, now) {
  const pressed = player.role === 'sitter' && down;
  const tag = pressed && !player.chaseInput?.down && x === 0 && z === 0;
  player.chaseInput = { x, z, down: pressed, sprint, at: now };
  if (!tag) return;
  const cat = round.players.find(({ role }) => role === 'cat');
  if (cat.connected && canReach(player, cat)) {
    round.result = { reason: 'caught', winner: 'sitter', caughtMs: Math.round(now - round.startedAt) };
  }
}

export function stepChaseRound(round, now) {
  if (round.result) return;
  if (round.players.some(({ survived }) => !survived)) {
    round.result = { reason: 'left', winner: null };
    return;
  }
  if (round.startedAt === null) {
    if (now >= round.loadDeadline) round.result = { reason: 'load-timeout', winner: null };
    return;
  }
  if (now < round.startedAt) return;

  const until = Math.min(now, round.deadline);
  for (const actor of round.players) {
    const input = actor.chaseInput;
    const elapsed = Math.max(0, until - round.lastTick);
    const inputMs = input ? Math.max(0, Math.min(until, input.at + INPUT_MS) - Math.max(round.lastTick, input.at)) : 0;
    if (inputMs > 0) move(actor, input, Math.min(100, inputMs));
    const recoveryMs = input?.sprint ? elapsed - inputMs : elapsed;
    actor.stamina = Math.min(1, actor.stamina + recoveryMs / RECOVER_MS);
  }
  const cat = round.players.find(({ role }) => role === 'cat');
  const sitter = round.players.find(({ role }) => role === 'sitter');
  round.reachable = cat.connected && canReach(sitter, cat);
  round.lastTick = until;
  if (now >= round.deadline) round.result = { reason: 'time', winner: 'cat' };
}
