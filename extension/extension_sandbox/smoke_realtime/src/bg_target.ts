// This file is auto-written by scripts/bg-loop.js.
// It's safe to overwrite and exists so TypeScript always has a starting point.

export const BG_LOOP_ITER = 0;
export const BG_LOOP_AT = "never";

export function bgWork(n: number) {
  const k = Math.max(0, Math.min(8000, Number(n) || 0));
  let acc = 0;
  for (let j = 0; j < k; j++) acc = (acc * 33 + j) % 104729;
  return acc;
}

