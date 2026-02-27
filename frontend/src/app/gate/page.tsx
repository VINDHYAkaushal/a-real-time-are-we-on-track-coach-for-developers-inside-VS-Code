import Link from "next/link";

import { CursorGlow } from "@/components/cursor-glow";
import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { GateClient } from "./GateClient";

export const runtime = "nodejs";

export default async function GatePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const nextPath = typeof sp?.next === "string" && sp.next.trim() ? sp.next : "/";
  return (
    <StickyProfileNavShell
      hideNav
      crumbs={[
        { label: "sploink", href: "/" },
        { label: "access" },
      ]}
    >
      <CursorGlow />
      <div className="mx-auto max-w-lg pb-20">
        <div className="rounded-2xl border border-border/50 bg-card/40 p-6">
          <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
            Sploink
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight">Password required</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This environment is temporarily gated while we iterate on the extension experience.
          </p>

          <div className="mt-6">
            <GateClient nextPath={nextPath} />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/docs"
              className="inline-flex rounded-xl border border-border/50 bg-card/30 px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              docs
            </Link>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex rounded-xl border border-border/50 bg-card/30 px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              github
            </a>
          </div>
        </div>
      </div>
    </StickyProfileNavShell>
  );
}

