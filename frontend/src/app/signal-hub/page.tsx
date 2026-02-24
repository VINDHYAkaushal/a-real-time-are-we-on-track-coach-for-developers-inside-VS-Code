"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { MOCK_CORE_SIGNALS, MOCK_PROPOSALS } from "@/lib/signals/mockProposals";
import type { SignalCategory, SignalStatus } from "@/lib/signals/types";
import { FiltersSidebar } from "@/components/signalHub/FiltersSidebar";
import { ProposalCard } from "@/components/signalHub/ProposalCard";

export default function SignalHubPage() {
  const [status, setStatus] = useState<"all" | SignalStatus>("all");
  const [category, setCategory] = useState<"all" | SignalCategory>("all");
  const [sortBy, setSortBy] = useState<"upvotes" | "comments" | "recent">("upvotes");

  const proposals = useMemo(() => {
    const filtered = MOCK_PROPOSALS.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (category !== "all" && p.category !== category) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "upvotes") return b.upvotes - a.upvotes;
      if (sortBy === "comments") return b.comments - a.comments;
      return new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime();
    });
  }, [status, category, sortBy]);

  return (
    <StickyProfileNavShell
      crumbs={[
        { label: "devpulse.io", href: "/" },
        { label: "signal hub" },
      ]}
      right={
        <Link
          href="/achievements"
          className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          achievements
        </Link>
      }
    >
      <header className="mb-8 animate-fade-in-up">
        <div className="flex items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="text-3xl font-bold tracking-tight">Signal Proposal Hub</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Community-submitted behavioral signals. Reviewed, versioned, and evaluated for inclusion in the core
              taxonomy.
            </p>
          </div>

          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-2 text-sm text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
          >
            <Plus className="h-4 w-4" />
            Submit proposal
          </button>
        </div>
      </header>

      <div className="grid grid-cols-12 gap-6">
        <FiltersSidebar
          status={status}
          setStatus={setStatus}
          category={category}
          setCategory={setCategory}
          sortBy={sortBy}
          setSortBy={setSortBy}
        />

        <section className="col-span-12 lg:col-span-9 space-y-4">
          <section className="rounded-xl border border-border/50 bg-card/20 p-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              Core signals (maintained)
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {MOCK_CORE_SIGNALS.map((s) => (
                <span
                  key={s.name}
                  className="rounded border border-border/50 bg-secondary/50 px-2 py-1 font-mono text-[10px] text-muted-foreground"
                >
                  {s.name} · {s.category} · {s.version}
                </span>
              ))}
            </div>
          </section>

          {proposals.map((p) => (
            <ProposalCard key={p.id} proposal={p} />
          ))}
        </section>
      </div>
    </StickyProfileNavShell>
  );
}

