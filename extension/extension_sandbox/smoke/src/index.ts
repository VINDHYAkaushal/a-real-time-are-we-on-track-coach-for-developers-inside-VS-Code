export function add(a: number, b: number) {
  return a + b;
}

// Keep this file clean so "typecheck" failures are controlled by src/broken.ts.
console.log("smoke ok:", add(1, 2));

