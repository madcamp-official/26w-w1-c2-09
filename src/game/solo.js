const TIGER_VISIBLE_MS = 3_400;
const TIGER_INTERVAL_MS = 6_300;

export function tigerAt(elapsed) {
  const time = elapsed - 2_400;
  if (time < 0 || time % TIGER_INTERVAL_MS >= TIGER_VISIBLE_MS) return null;
  const pass = Math.floor(time / TIGER_INTERVAL_MS);
  const progress = time % TIGER_INTERVAL_MS / TIGER_VISIBLE_MS;
  const direction = pass % 2 === 0 ? 1 : -1;
  return { x: 50 + (progress - 0.5) * 128 * direction, direction, frame: Math.floor(time / 135) % 2 };
}
