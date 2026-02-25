import { add } from "./add.mjs";

export function main() {
  return add(1, 2);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(main());
}

