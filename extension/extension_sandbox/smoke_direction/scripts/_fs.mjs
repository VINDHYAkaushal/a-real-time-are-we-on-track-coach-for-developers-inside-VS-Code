import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(process.cwd());
export const SRC = path.join(ROOT, "src");

export function write(fileRel, contents) {
  const p = path.join(ROOT, fileRel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, contents, "utf8");
}

export function touchMany(prefix, count) {
  for (let i = 0; i < count; i++) {
    const name = `${prefix}_${String(i).padStart(2, "0")}.ts`;
    const contents = `export const v${i} = ${Date.now()} as const;\n`;
    write(`src/${name}`, contents);
  }
}

