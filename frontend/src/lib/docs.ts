import fs from "node:fs/promises";
import path from "node:path";

export type DocMeta = { slug: string; title: string; filename: string; chapter: number };

function docsDir() {
  // Next.js runs with cwd = frontend/; docs live at repoRoot/docs.
  return path.join(process.cwd(), "..", "docs");
}

function titleFromSlug(slug: string) {
  const parts = slug.split(/[-_]/g).filter(Boolean);
  // If filename is prefixed like "01-introduction", drop the numeric prefix in the title.
  const withoutNumericPrefix = parts.length > 1 && /^\d+$/.test(parts[0] ?? "") ? parts.slice(1) : parts;
  return withoutNumericPrefix.map((w) => w[0]?.toUpperCase() + w.slice(1)).join(" ");
}

export async function listDocs(): Promise<DocMeta[]> {
  const entries = await fs.readdir(docsDir(), { withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".md"))
    .map((e) => e.name)
    .sort((a, b) => {
      const aSlug = a.replace(/\.md$/i, "");
      const bSlug = b.replace(/\.md$/i, "");
      const aNum = /^(\d+)[-_]/.exec(aSlug)?.[1];
      const bNum = /^(\d+)[-_]/.exec(bSlug)?.[1];
      if (aNum && bNum) return Number(aNum) - Number(bNum);
      if (aNum) return -1;
      if (bNum) return 1;
      return a.localeCompare(b);
    });

  return files.map((filename, idx) => {
    const slug = filename.replace(/\.md$/i, "");
    return { slug, title: titleFromSlug(slug), filename, chapter: idx + 1 };
  });
}

export async function readDocMarkdown(slug: string): Promise<{ filename: string; markdown: string } | null> {
  const safeSlug = slug.replace(/[^a-z0-9-_]/gi, "");
  if (!safeSlug) return null;
  const filename = `${safeSlug}.md`;
  const fullPath = path.join(docsDir(), filename);
  try {
    const markdown = await fs.readFile(fullPath, "utf8");
    return { filename, markdown };
  } catch {
    return null;
  }
}

