// 1:1 역할 교대전의 눈치 싸움. 고양이는 💢를 띄운 뒤 언제 돌아볼지, 아니면 안 돌아볼지 직접 정한다.
export const STANDOFF = {
  lives: 3,
  // 💢가 떠 있는 가장 긴 시간. 그때까지 돌아보지 않으면 속임수로 끝난다.
  warnMs: 2_500,
  // 💢가 뜨자마자 돌아보면 피할 수 없어서 이만큼은 기다려야 한다.
  minWarnMs: 600,
  cooldownMs: 1_500,
  // 💢가 떠 있을 때 쓰다듬으면 시간이 이만큼 빨리 찬다.
  riskRate: 2,
  penaltyMs: 3_000,
  stunMs: 1_500,
  dashes: 2,
  dashMs: 1_500,
  dashSpeed: 2.6,
  treats: 1,
  treatMs: 3_000,
};
const EVENT_MS = 1_300;

export function makeStandoff(startedAt) {
  return {
    lives: STANDOFF.lives, dashes: STANDOFF.dashes, treats: STANDOFF.treats,
    warnAt: startedAt, warnUntil: startedAt, dashUntil: startedAt, treatUntil: startedAt, stunUntil: startedAt,
    // 고양이에게는 💢를 띄운 순간의 기록만 보여줘 지금 쓰다듬는지 숨긴다.
    shownPetMs: 0, event: null, events: 0,
  };
}

function announce(duel, type, at) {
  duel.events += 1;
  duel.event = { id: duel.events, type, until: at + EVENT_MS };
}

export const standoffWarning = (round, at) => Boolean(round.standoff && at < round.standoff.warnUntil);

export function playStandoffSkill(round, player, skill, at) {
  const duel = round.standoff;
  if (!duel || round.result || at < round.startedAt || at < round.lookingUntil || at < duel.treatUntil) return false;
  const warning = standoffWarning(round, at);
  if (player.role === 'sitter') {
    if (skill !== 'treat' || !duel.treats) return false;
    duel.treats -= 1;
    duel.treatUntil = at + STANDOFF.treatMs;
    duel.warnUntil = duel.dashUntil = at;
    round.cooldownUntil = duel.treatUntil + 500;
    round.destination = { x: round.cat.x, y: round.cat.y };
    announce(duel, 'treat', at);
    return true;
  }
  if (skill === 'warn' && !warning && at >= round.cooldownUntil) {
    duel.warnAt = at;
    duel.warnUntil = at + STANDOFF.warnMs;
    duel.shownPetMs = round.players.find(({ role }) => role === 'sitter').totalHeldMs;
    round.cooldownUntil = duel.warnUntil + STANDOFF.cooldownMs;
    return true;
  }
  if (skill === 'turn' && warning && at - duel.warnAt >= STANDOFF.minWarnMs) {
    duel.warnUntil = at;
    round.turnAt = at;
    return true;
  }
  if (skill === 'dash' && duel.dashes && at >= duel.dashUntil) {
    duel.dashes -= 1;
    duel.dashUntil = at + STANDOFF.dashMs;
    announce(duel, 'dash', at);
    return true;
  }
  return false;
}

// 집사가 쓰다듬은 시간을 더하고, 고양이가 돌아봤으면 결과를 정한다. 목숨이 다하면 true를 돌려준다.
export function stepStandoff(round, sitter, at, elapsed, turning, goal) {
  const duel = round.standoff;
  if (at < duel.stunUntil) sitter.touching = false;
  if (sitter.touching && at >= round.lookingUntil) {
    const gain = elapsed * (standoffWarning(round, at) ? STANDOFF.riskRate : 1);
    sitter.totalHeldMs = Math.min(goal, sitter.totalHeldMs + gain);
    sitter.score = sitter.totalHeldMs / 100;
  }
  if (!turning) return false;
  round.cooldownUntil = at + STANDOFF.cooldownMs;
  if (!sitter.touching) {
    announce(duel, 'dodged', at);
    return false;
  }
  duel.lives -= 1;
  duel.stunUntil = at + STANDOFF.stunMs;
  sitter.totalHeldMs = Math.max(0, sitter.totalHeldMs - STANDOFF.penaltyMs);
  sitter.score = sitter.totalHeldMs / 100;
  sitter.touching = false;
  announce(duel, 'caught', at);
  return duel.lives === 0;
}

export function standoffState(round, now) {
  const duel = round?.standoff;
  if (!duel) return null;
  const left = (until) => Math.max(0, until - now);
  return {
    lives: duel.lives, dashes: duel.dashes, treats: duel.treats,
    turnReadyMs: standoffWarning(round, now) ? left(duel.warnAt + STANDOFF.minWarnMs) : 0,
    warnMs: left(duel.warnUntil), dashMs: left(duel.dashUntil), treatMs: left(duel.treatUntil), stunMs: left(duel.stunUntil),
    event: duel.event && now < duel.event.until ? { id: duel.event.id, type: duel.event.type } : null,
  };
}
