import { lastTick, ticks } from "./work";
import { hotspotValue } from "./hotspot";

export function summary() {
  return { lastTick, ticks: ticks.length, hotspotValue };
}

