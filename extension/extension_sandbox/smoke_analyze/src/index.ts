import { demoSession } from "./work";
import { bgHash } from "./bg_target";

const out = demoSession(7);
console.log("smoke_analyze ok:", out.items.length, out.summary.total, bgHash("hello"));

