// 모찌나가요 마을의 한 손 두 집사. 한 사람은 손을 옮기고 다른 사람은 누른다.
export function makeShared() {
  return { aim: { x: 0.5, y: 0.62 }, pressAt: null, waitForRelease: false, touching: false, lives: 3, score: 0, heldMs: 0, lastTouch: null };
}

export function setSharedInput(round, player, point, down, now) {
  if (player.role === 'guide') {
    if (down) round.coop.aim = point;
  } else {
    if (!down) round.coop.waitForRelease = false;
    round.coop.pressAt = down && !round.coop.waitForRelease ? now : null;
  }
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

export const teamScore = (round) => Math.floor(round.coop.score + 0.00001);
