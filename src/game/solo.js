export const TREAT_POINTS = 25;
export const TREAT_VISIBLE_MS = 1_750;
export const TREAT_INTERVAL_MS = 4_200;
const TREAT_SPOTS = [[22, 30], [77, 37], [51, 24], [32, 44], [73, 25]];
const TIGER_VISIBLE_MS = 3_400;
const TIGER_INTERVAL_MS = 6_300;

export function treatAt(elapsed) {
  const time = elapsed - 1_800;
  if (time < 0 || time % TREAT_INTERVAL_MS >= TREAT_VISIBLE_MS) return null;
  const id = Math.floor(time / TREAT_INTERVAL_MS);
  const [x, y] = TREAT_SPOTS[id % TREAT_SPOTS.length];
  return { id, x, y };
}

export function tigerAt(elapsed) {
  const time = elapsed - 2_400;
  if (time < 0 || time % TIGER_INTERVAL_MS >= TIGER_VISIBLE_MS) return null;
  const pass = Math.floor(time / TIGER_INTERVAL_MS);
  const progress = time % TIGER_INTERVAL_MS / TIGER_VISIBLE_MS;
  const direction = pass % 2 === 0 ? 1 : -1;
  return { x: 50 + (progress - 0.5) * 128 * direction, direction, frame: Math.floor(time / 135) % 2 };
}
