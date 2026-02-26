import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const targetsDir = path.join(root, "targets");
const files = ["a.ts", "b.ts", "c.ts", "d.ts", "e.ts", "f.ts", "g.ts", "h.ts"];

let total = 0;
for (const f of files) {
  const p = path.join(targetsDir, f);
  let text = "";
  try {
    text = fs.readFileSync(p, "utf8");
  } catch {
    console.log(`[show] missing ${path.relative(root, p)}`);
    continue;
  }
  total += text.length;
  const blobMatch = text.match(/export const blob = "([\s\S]*?)";\s*$/m);
  const blobLen = blobMatch ? blobMatch[1].length : 0;
  console.log(`[show] ${f}: file=${text.length} chars, blob=${blobLen} chars`);
}
console.log(`[show] total=${total} chars`);

