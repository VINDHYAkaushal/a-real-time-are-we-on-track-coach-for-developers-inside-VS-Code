export const STREAM_ITER = 0;

export function sumSquares(n: number) {
  let acc = 0;
  for (let j = 0; j <= n; j++) acc += j * j;
  return acc;
}

