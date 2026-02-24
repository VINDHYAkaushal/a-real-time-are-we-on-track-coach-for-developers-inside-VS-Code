"use client";

import type { SignalCategory, SignalStatus } from "@/lib/signals/types";

export function FiltersSidebar({
  status,
  setStatus,
  category,
  setCategory,
  sortBy,
  setSortBy,
}: {
  status: "all" | SignalStatus;
  setStatus: (v: "all" | SignalStatus) => void;
  category: "all" | SignalCategory;
  setCategory: (v: "all" | SignalCategory) => void;
  sortBy: "upvotes" | "comments" | "recent";
  setSortBy: (v: "upvotes" | "comments" | "recent") => void;
}) {
  return (
    <aside className="col-span-12 lg:col-span-3">
      <div className="rounded-xl border border-border/50 bg-card/40 p-5 lg:sticky lg:top-20">
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
          Filters
        </div>

        <div className="mt-4 space-y-4">
          <label className="block">
            <div className="mb-2 text-xs text-muted-foreground">Status</div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "all" | SignalStatus)}
              className="w-full rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-sm text-foreground"
            >
              <option value="all">All</option>
              <option value="Draft">Draft</option>
              <option value="Under Review">Under Review</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Rejected</option>
              <option value="Experimental">Experimental</option>
            </select>
          </label>

          <label className="block">
            <div className="mb-2 text-xs text-muted-foreground">Category</div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as "all" | SignalCategory)}
              className="w-full rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-sm text-foreground"
            >
              <option value="all">All</option>
              <option value="Architecture">Architecture</option>
              <option value="Infrastructure">Infrastructure</option>
              <option value="Collaboration">Collaboration</option>
              <option value="Documentation">Documentation</option>
              <option value="Refactoring">Refactoring</option>
              <option value="Impact">Impact</option>
            </select>
          </label>

          <label className="block">
            <div className="mb-2 text-xs text-muted-foreground">Sort by</div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "upvotes" | "comments" | "recent")}
              className="w-full rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-sm text-foreground"
            >
              <option value="upvotes">Most upvoted</option>
              <option value="comments">Most discussed</option>
              <option value="recent">Recently updated</option>
            </select>
          </label>
        </div>
      </div>
    </aside>
  );
}

