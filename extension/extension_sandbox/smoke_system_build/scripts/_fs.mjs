import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(process.cwd());

export function write(rel, contents) {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, contents, "utf8");
}

export function read(rel) {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
}

export function touch(rel) {
  const prev = read(rel) ?? "";
  const stamp = `// touch: ${new Date().toISOString()}\n`;
  write(rel, stamp + prev.replace(/^\/\/ touch:.*\n/, ""));
}

export function touchMany(prefix, count) {
  for (let i = 0; i < count; i++) {
    const rel = `src/${prefix}/m${String(i).padStart(2, "0")}.ts`;
    write(rel, `export const v${i} = ${Date.now()} as const;\n`);
  }
}

