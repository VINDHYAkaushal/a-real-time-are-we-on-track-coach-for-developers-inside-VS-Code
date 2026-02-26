import { add } from "./lib.js";
import { maybeBrokenValue } from "./maybeBroken.js";

export function run() {
  return add(1, 2) + maybeBrokenValue();
}

