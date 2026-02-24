import Link from "next/link";
import { getServerSession } from "next-auth";

import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { authOptions } from "@/auth";
import { listDocs } from "@/lib/docs";
import { DocsSidebar } from "@/components/docs/DocsSidebar";
import { readLatestSnapshot } from "@/lib/snapshotStore";
import { timeAgo } from "@/lib/timeAgo";

export default async function DocsIndexPage() {
  const session = await getServerSession(authOptions);
  const username = session?.githubLogin ?? undefined;
  const latest = username ? await readLatestSnapshot(username) : null;
  const syncLabel = latest?.dataFreshness ? `synced ${timeAgo(latest.dataFreshness)}` : latest ? "synced" : undefined;

  const docs = await listDocs();

  return (
    <StickyProfileNavShell
      crumbs={[
        { label: "devpulse.io", href: "/" },
        { label: "docs" },
      ]}
      username={username}
      syncLabel={syncLabel}
      isOwner={!!username}
    >
      <header className="max-w-3xl animate-fade-in-up">
        <h1 className="text-3xl font-bold tracking-tight">Docs</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Public documentation for the DevPulse framework — APIs, setup, and methodology.
        </p>
      </header>

      <div className="mt-8 grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-3">
          <DocsSidebar docs={docs} />
        </div>

        <div className="col-span-12 lg:col-span-9">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {docs.map((d) => (
              <Link
                key={d.slug}
                href={`/docs/${encodeURIComponent(d.slug)}`}
                className="rounded-xl border border-border/50 bg-card/40 p-5 hover-lift hover:border-primary/30 hover:bg-card/60"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <div className="text-sm font-semibold tracking-tight">{d.title}</div>
                  <div className="font-mono text-[10px] text-muted-foreground">
                    CH {String(d.chapter).padStart(2, "0")}
                  </div>
                </div>
                <div className="mt-2 font-mono text-xs text-muted-foreground">{d.filename}</div>
              </Link>
            ))}
          </div>

          <div className="mt-10 rounded-xl border border-border/50 bg-card/20 p-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              Open source
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Prefer reading on GitHub? Browse the markdown source in the repo&apos;s <code>docs/</code> folder.
            </p>
            <a
              className="mt-3 inline-flex rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              href="https://github.com/sploink-ai/sploinkrecruiter/tree/main/docs"
              target="_blank"
              rel="noreferrer"
            >
              view on GitHub
            </a>
          </div>
        </div>
      </div>
    </StickyProfileNavShell>
  );
}

