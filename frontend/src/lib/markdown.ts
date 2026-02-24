import { remark } from "remark";
import remarkGfm from "remark-gfm";
import remarkHtml from "remark-html";
import remarkSlug from "remark-slug";

export async function renderMarkdownToHtml(markdown: string): Promise<string> {
  // `remark-slug` bundles its own unified/vfile types, which can conflict with our TypeScript
  // dependency graph. Casting keeps runtime behavior while avoiding type-level incompatibilities.
  const slugPlugin = remarkSlug as unknown as any;
  const file = await remark().use(remarkGfm).use(slugPlugin).use(remarkHtml).process(markdown);
  return String(file);
}

