import { AUDIENCE_EFFECTS } from './modes.js';

const RESCUE_HOLD_MS = 800;
const HEAT_MS = 12_000;
const HEAT_COUNT = 3;

export function makeRescue() {
  return { charges: 2, total: 0, mark: null, rescuer: null, heldMs: 0, notice: null, noticeUntil: 0 };
}

export function stepRescue(round, at, elapsed, freshHand) {
  const data = round.rescue;
  const sitters = round.players.filter(({ role }) => role === 'sitter');
  const caught = sitters.filter(({ connected, stopped }) => connected && stopped === 'caught')
    .sort((a, b) => a.eliminatedAt - b.eliminatedAt);
  if (!caught.length || !data.charges) {
    data.mark = null;
    data.rescuer = null;
    data.heldMs = 0;
    return;
  }
  data.mark ??= { x: round.cat.x < 0.5 ? 0.82 : 0.18, y: 0.26 };
  const rescuer = sitters.find((player) => player.survived && freshHand(player.hand)
    && Math.hypot((player.hand.x - data.mark.x) / 0.062, (player.hand.y - data.mark.y) / 0.09) <= 1);
  if (data.rescuer !== rescuer?.id) {
    data.rescuer = rescuer?.id ?? null;
    data.heldMs = 0;
  }
  if (!rescuer) return;
  data.heldMs += elapsed;
  if (data.heldMs < RESCUE_HOLD_MS) return;

  const revived = caught[0];
  revived.survived = true;
  revived.stopped = '';
  revived.eliminatedAt = null;
  revived.heldMs = 0;
  revived.lastTouch = null;
  rescuer.score += 15;
  data.total += 1;
  data.charges -= 1;
  data.notice = { rescuer: rescuer.id, revived: revived.id };
  data.noticeUntil = at + 4_000;
  if (caught.length > 1 && data.charges) {
    data.mark = { x: 1 - data.mark.x, y: data.mark.y };
  } else {
    data.mark = null;
  }
  data.rescuer = null;
  data.heldMs = 0;
}

export function rescueState(rescue, now) {
  if (!rescue) return null;
  return {
    charges: rescue.charges, total: rescue.total, mark: rescue.mark,
    progress: Math.min(1, rescue.heldMs / RESCUE_HOLD_MS), rescuer: rescue.rescuer,
    notice: now < rescue.noticeUntil ? rescue.notice : null,
  };
}

export function makeAudience(startedAt) {
  return { heat: 1, until: startedAt + HEAT_MS, votes: new Map(), effect: null, applied: [] };
}

function voteCounts(votes) {
  return Object.fromEntries(AUDIENCE_EFFECTS.map(({ id }) => [id, Array.from(votes.values()).filter((vote) => vote === id).length]));
}

export function voteAudience(round, id, effect, heat, at) {
  const audience = round.audience;
  if (!audience || round.result || audience.heat !== heat || heat >= HEAT_COUNT
      || at < round.startedAt || at >= audience.until || !AUDIENCE_EFFECTS.some(({ id }) => id === effect)) return false;
  audience.votes.set(id, effect);
  return true;
}

export function startNextHeat(round, at, nextTurnDelay) {
  const data = round.audience;
  if (!data || at < data.until || data.heat === HEAT_COUNT) return;
  const counts = voteCounts(data.votes);
  const selected = [...AUDIENCE_EFFECTS].sort((a, b) => counts[b.id] - counts[a.id])[0].id;
  data.effect = counts[selected] > 0 ? selected : null;
  data.heat += 1;
  data.applied.push({ heat: data.heat, effect: data.effect, votes: counts[selected] });
  round.turnAt = data.until + nextTurnDelay;
  round.lookingUntil = data.until;
  data.until += HEAT_MS;
  data.votes.clear();
  for (const player of round.players) {
    if (player.stopped === 'caught') {
      player.survived = true;
      player.stopped = '';
      player.eliminatedAt = null;
    }
    player.hand = null;
    player.touching = false;
    player.heldMs = 0;
    player.lastTouch = null;
  }
}

export function audienceState(round, viewer, now) {
  const data = round?.audience;
  if (!data) return null;
  return {
    heat: data.heat, effect: data.effect, applied: data.applied,
    votingMs: data.heat < HEAT_COUNT && !round.result && now >= round.startedAt ? Math.max(0, data.until - now) : 0,
    vote: data.votes.get(viewer) ?? null,
    votes: voteCounts(data.votes),
  };
}
