import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";

import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { authOptions } from "@/auth";
import { renderMarkdownToHtml } from "@/lib/markdown";
import { listDocs, readDocMarkdown } from "@/lib/docs";
import { DocsSidebar } from "@/components/docs/DocsSidebar";
import { DocsToc, type TocItem } from "@/components/docs/DocsToc";
import GithubSlugger from "github-slugger";
import { readLatestSnapshot } from "@/lib/snapshotStore";
import { timeAgo } from "@/lib/timeAgo";

function extractToc(markdown: string): TocItem[] {
  const slugger = new GithubSlugger();
  const lines = markdown.split("\n");
  const items: TocItem[] = [];
  let h2 = 0;
  let h3 = 0;
  for (const line of lines) {
    const m = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const depth = m[1].length as 2 | 3;
    const text = m[2].replace(/\s+#.*$/, "").trim(); // remove trailing " #"
    const id = slugger.slug(text);
    if (depth === 2) {
      h2 += 1;
      h3 = 0;
      items.push({ id, text, depth, number: String(h2) });
    } else {
      if (h2 === 0) h2 = 1;
      h3 += 1;
      items.push({ id, text, depth, number: `${h2}.${h3}` });
    }
  }
  return items;
}

export default async function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: raw } = await params;
  const slug = decodeURIComponent(raw || "");

  const session = await getServerSession(authOptions);
  const username = session?.githubLogin ?? undefined;
  const latest = username ? await readLatestSnapshot(username) : null;
  const syncLabel = latest?.dataFreshness ? `synced ${timeAgo(latest.dataFreshness)}` : latest ? "synced" : undefined;

  const doc = await readDocMarkdown(slug);
  if (!doc) return notFound();

  const html = await renderMarkdownToHtml(doc.markdown);
  const toc = extractToc(doc.markdown);
  const docs = await listDocs();
  const githubUrl = `https://github.com/sploink-ai/sploinkrecruiter/blob/main/docs/${encodeURIComponent(doc.filename)}`;

  return (
    <StickyProfileNavShell
      crumbs={[
        { label: "devpulse.io", href: "/" },
        { label: "docs", href: "/docs" },
        { label: slug },
      ]}
      right={
        <a
          className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
          href={githubUrl}
          target="_blank"
          rel="noreferrer"
        >
          view on GitHub
        </a>
      }
      username={username}
      syncLabel={syncLabel}
      isOwner={!!username}
    >
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-3">
          <DocsSidebar docs={docs} />
        </div>

        <div className="col-span-12 lg:col-span-9">
          <DocsToc items={toc} variant="top" />

          <article
            className="markdown mt-6 rounded-xl border border-border/50 bg-card/30 p-6"
            dangerouslySetInnerHTML={{ __html: html }}
          />

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/docs"
              className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              ← back to docs
            </Link>
            <a
              className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
            >
              edit on GitHub
            </a>
          </div>
        </div>
      </div>
    </StickyProfileNavShell>
  );
}

