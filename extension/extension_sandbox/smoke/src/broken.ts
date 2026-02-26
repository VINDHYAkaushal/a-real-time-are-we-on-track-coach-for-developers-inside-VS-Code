import { add } from "./index";

// INTENTIONAL TYPE ERROR: "2" is a string, not a number.
// Fix it to `2` and rerun "Smoke: typecheck".
export const result: number = add(1, "2");
console.log("broken:", result);

