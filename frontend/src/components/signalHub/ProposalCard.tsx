"use client";

import { ArrowUpCircle, Award, MessageSquare } from "lucide-react";
import type { SignalProposal } from "@/lib/signals/types";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ProposalCard({
  proposal,
  onToggleUpvote,
  onOpenComments,
  busy,
}: {
  proposal: SignalProposal;
  onToggleUpvote?: (p: SignalProposal) => void;
  onOpenComments?: (p: SignalProposal) => void;
  busy?: boolean;
}) {
  return (
    <section className="rounded-xl border border-border/50 bg-card/40 p-6 hover-lift hover:border-primary/30 hover:bg-card/60">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold tracking-tight">{proposal.name}</h3>

            <span className="rounded border border-border/50 bg-secondary/50 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              {proposal.category}
            </span>

            <span className="rounded border border-border/50 bg-background/40 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              {proposal.status}
            </span>

            {proposal.researchBacked && (
              <span className="inline-flex items-center gap-1 rounded border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
                <Award className="h-3 w-3" />
                Research-backed
              </span>
            )}
          </div>

          <div className="mt-1 text-xs text-muted-foreground">
            by {proposal.author} • {proposal.version} • Updated {formatDate(proposal.lastUpdated)}
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => onToggleUpvote?.(proposal)}
            className={[
              "flex items-center gap-1 font-mono text-xs transition-colors",
              proposal.viewerHasUpvoted ? "text-primary" : "text-muted-foreground hover:text-primary",
              busy ? "opacity-60 cursor-not-allowed" : "",
            ].join(" ")}
            aria-label={proposal.viewerHasUpvoted ? "Remove upvote" : "Upvote"}
            title={proposal.viewerHasUpvoted ? "Upvoted" : "Upvote"}
          >
            <ArrowUpCircle className="h-4 w-4" />
            <span>{proposal.upvotes}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenComments?.(proposal)}
            className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors font-mono text-xs"
            aria-label="Open comments"
            title="Comments"
          >
            <MessageSquare className="h-4 w-4" />
            <span>{proposal.comments}</span>
          </button>
        </div>
      </div>

      <div className="mt-4 border-t border-border/30 pt-4 text-sm text-muted-foreground leading-relaxed">
        {proposal.description}
      </div>

      <div className="mt-4 rounded-lg border border-border/50 bg-background/40 p-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
          Problem statement
        </div>
        <div className="mt-2 text-sm text-muted-foreground">{proposal.problemStatement}</div>
      </div>
    </section>
  );
}

