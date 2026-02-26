// This file is intentionally "clean" (no diagnostics) and intended to be edited heavily.
// Have an agent generate a few big helpers here to create churn while keeping typecheck green.

export function doWork(n: number) {
  let acc = 0;
  for (let i = 0; i < n; i++) acc += i * 2 + 1;
  return acc;
}

export function chunk<T>(arr: T[], size: number): T[][] {
  const s = Math.max(1, Math.floor(size));
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += s) out.push(arr.slice(i, i + s));
  return out;
}

