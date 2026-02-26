// Intentionally clean file meant for heavy, continuous edits (agent dump).

export function sumSquares(n: number) {
  let acc = 0;
  for (let i = 0; i <= n; i++) acc += i * i;
  return acc;
}

