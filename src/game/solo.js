export const TREAT_POINTS = 25;
export const TREAT_VISIBLE_MS = 2_400;
export const TREAT_INTERVAL_MS = 4_200;
const TREAT_LANES = [22, 77, 51, 32, 72];
const TIGER_VISIBLE_MS = 3_400;
const TIGER_INTERVAL_MS = 6_300;

export function treatAt(elapsed) {
  const time = elapsed - 1_800;
  const fall = time % TREAT_INTERVAL_MS;
  if (time < 0 || fall >= TREAT_VISIBLE_MS) return null;
  const id = Math.floor(time / TREAT_INTERVAL_MS);
  const progress = fall / TREAT_VISIBLE_MS;
  const x = TREAT_LANES[id % TREAT_LANES.length] + Math.sin(Math.PI * progress) * (id % 2 === 0 ? 4 : -4);
  return { id, x, y: -14 + progress * 128 };
}

export function tigerAt(elapsed) {
  const time = elapsed - 2_400;
  if (time < 0 || time % TIGER_INTERVAL_MS >= TIGER_VISIBLE_MS) return null;
  const pass = Math.floor(time / TIGER_INTERVAL_MS);
  const progress = time % TIGER_INTERVAL_MS / TIGER_VISIBLE_MS;
  const direction = pass % 2 === 0 ? 1 : -1;
  return { x: 50 + (progress - 0.5) * 128 * direction, direction, frame: Math.floor(time / 135) % 2 };
}
