const RESCUE_HOLD_MS = 800;
// 집사가 혼자면 구해 줄 친구가 없어서 스스로 탈출한다.
const ESCAPE_HOLD_MS = 1_500;
const ESCAPE_LIMIT_MS = 6_000;
// 고양이가 이만큼 가까이 오면 발자국이 반대편으로 옮겨 간다. 누른 만큼은 그대로 남는다.
const SCARE_DISTANCE = 0.2;
const AFTER_ESCAPE_MS = 1_500;

export function makeRescue(solo) {
  return { solo, charges: 2, total: 0, mark: null, rescuer: null, heldMs: 0, escapeUntil: 0, notice: null, noticeUntil: 0 };
}

// 혼자 들킨 집사가 아직 발자국을 눌러 돌아올 수 있는지 본다.
export function canEscape(round, player) {
  return Boolean(round.rescue?.solo && player?.role === 'sitter' && player.stopped === 'caught'
    && round.rescue.charges && !round.result);
}

const onMark = (hand, mark) => Math.hypot((hand.x - mark.x) / 0.062, (hand.y - mark.y) / 0.09) <= 1;
const markAwayFrom = (cat) => ({ x: cat.x < 0.5 ? 0.82 : 0.18, y: 0.26 });

function clearMark(data) {
  data.mark = null;
  data.rescuer = null;
  data.heldMs = 0;
}

function revive(round, rescuer, revived, at) {
  const data = round.rescue;
  revived.survived = true;
  revived.stopped = '';
  revived.eliminatedAt = null;
  revived.heldMs = 0;
  revived.lastTouch = null;
  data.total += 1;
  data.charges -= 1;
  data.notice = { rescuer: rescuer.id, revived: revived.id };
  data.noticeUntil = at + 4_000;
}

function stepEscape(round, at, elapsed, freshHand, sitter) {
  const data = round.rescue;
  if (!canEscape(round, sitter)) {
    clearMark(data);
    return;
  }
  if (!data.mark) {
    data.mark = markAwayFrom(round.cat);
    data.escapeUntil = at + ESCAPE_LIMIT_MS;
  }
  if (at >= data.escapeUntil) {
    data.charges = 0;
    clearMark(data);
    return;
  }
  if (Math.hypot(round.cat.x - data.mark.x, round.cat.y - data.mark.y) < SCARE_DISTANCE) data.mark = markAwayFrom(round.cat);
  const holding = freshHand(sitter.hand) && onMark(sitter.hand, data.mark);
  data.rescuer = holding ? sitter.id : null;
  if (holding) data.heldMs += elapsed;
  if (data.heldMs < ESCAPE_HOLD_MS) return;
  revive(round, sitter, sitter, at);
  round.cooldownUntil = Math.max(round.cooldownUntil, at + AFTER_ESCAPE_MS);
  clearMark(data);
}

export function stepRescue(round, at, elapsed, freshHand) {
  const data = round.rescue;
  const sitters = round.players.filter(({ role }) => role === 'sitter');
  if (data.solo) {
    stepEscape(round, at, elapsed, freshHand, sitters[0]);
    return;
  }
  const caught = sitters.filter(({ connected, stopped }) => connected && stopped === 'caught')
    .sort((a, b) => a.eliminatedAt - b.eliminatedAt);
  if (!caught.length || !data.charges) {
    clearMark(data);
    return;
  }
  data.mark ??= markAwayFrom(round.cat);
  const rescuer = sitters.find((player) => player.survived && freshHand(player.hand) && onMark(player.hand, data.mark));
  if (data.rescuer !== rescuer?.id) {
    data.rescuer = rescuer?.id ?? null;
    data.heldMs = 0;
  }
  if (!rescuer) return;
  data.heldMs += elapsed;
  if (data.heldMs < RESCUE_HOLD_MS) return;

  const nextMark = caught.length > 1 && data.charges > 1 ? { x: 1 - data.mark.x, y: data.mark.y } : null;
  revive(round, rescuer, caught[0], at);
  rescuer.score += 15;
  clearMark(data);
  data.mark = nextMark;
}

export function rescueState(rescue, now) {
  if (!rescue) return null;
  return {
    solo: rescue.solo, charges: rescue.charges, total: rescue.total, mark: rescue.mark,
    progress: Math.min(1, rescue.heldMs / (rescue.solo ? ESCAPE_HOLD_MS : RESCUE_HOLD_MS)), rescuer: rescue.rescuer,
    escapeMs: rescue.solo && rescue.mark ? Math.max(0, rescue.escapeUntil - now) : 0,
    notice: now < rescue.noticeUntil ? rescue.notice : null,
  };
}
