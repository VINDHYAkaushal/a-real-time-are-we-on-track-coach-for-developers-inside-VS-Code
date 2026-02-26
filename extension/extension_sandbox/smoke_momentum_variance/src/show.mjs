import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const target = path.join(root, "target.ts");
const text = fs.readFileSync(target, "utf8");
const lines = text.split("\n");

console.log(`[show] ${path.relative(root, target)}: ${text.length} chars, ${lines.length} lines`);
console.log(lines.slice(-12).join("\n"));

