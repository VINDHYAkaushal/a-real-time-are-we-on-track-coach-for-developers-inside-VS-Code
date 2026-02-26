import { lastTick, ticks } from "./work";

export function summary() {
  return { lastTick, count: ticks.length };
}

