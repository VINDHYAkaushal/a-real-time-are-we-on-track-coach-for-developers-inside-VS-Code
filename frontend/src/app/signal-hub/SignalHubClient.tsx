"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import type { SignalCategory, SignalProposal, SignalStatus } from "@/lib/signals/types";
import { FiltersSidebar } from "@/components/signalHub/FiltersSidebar";
import { ProposalCard } from "@/components/signalHub/ProposalCard";

const CATEGORIES: SignalCategory[] = [
  "Architecture",
  "Infrastructure",
  "Collaboration",
  "Documentation",
  "Refactoring",
  "Impact",
];

function SubmitProposalDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (p: SignalProposal) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<SignalCategory>("Architecture");
  const [description, setDescription] = useState("");
  const [problemStatement, setProblemStatement] = useState("");
  const [researchBacked, setResearchBacked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/signal-hub/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, category, description, problemStatement, researchBacked }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as { proposal?: SignalProposal };
      if (!json?.proposal) throw new Error("Invalid response");
      onCreated(json.proposal);
      onClose();
      setName("");
      setDescription("");
      setProblemStatement("");
      setResearchBacked(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/70"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative w-full max-w-2xl rounded-2xl border border-border/60 bg-background/95 backdrop-blur-xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              Signal proposal
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-tight">Submit to the marketplace</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Proposals are public. Start as <span className="font-mono">Draft</span>, then move to review.
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
            onClick={onClose}
          >
            esc
          </button>
        </div>

        <div className="mt-6 grid gap-4">
          <label className="grid gap-2">
            <div className="text-xs text-muted-foreground">Name</div>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-sm text-foreground"
              placeholder="e.g. Test Coverage Trajectory"
            />
          </label>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-2">
              <div className="text-xs text-muted-foreground">Category</div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SignalCategory)}
                className="w-full rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-sm text-foreground"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2">
              <div className="text-xs text-muted-foreground">Research-backed</div>
              <button
                type="button"
                onClick={() => setResearchBacked((v) => !v)}
                className="inline-flex items-center justify-between rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-sm text-foreground"
              >
                <span className="text-muted-foreground">{researchBacked ? "Yes" : "No"}</span>
                <span className="font-mono text-xs text-muted-foreground">toggle</span>
              </button>
            </label>
          </div>

          <label className="grid gap-2">
            <div className="text-xs text-muted-foreground">Description</div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[90px] w-full rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-sm text-foreground"
              placeholder="What does this signal detect? Why does it matter?"
            />
          </label>

          <label className="grid gap-2">
            <div className="text-xs text-muted-foreground">Problem statement</div>
            <textarea
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              className="min-h-[90px] w-full rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-sm text-foreground"
              placeholder="What question is this signal trying to answer?"
            />
          </label>

          {error ? (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">
              {error}
            </div>
          ) : null}

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              className="rounded-xl border border-border/50 bg-card/40 px-4 py-2 text-sm text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
              onClick={onClose}
              disabled={loading}
            >
              cancel
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-xl border border-primary/50 bg-primary/10 px-4 py-2 text-sm text-primary hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-60"
              onClick={submit}
              disabled={loading}
            >
              {loading ? "submitting…" : "submit proposal"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

type ProposalComment = {
  id: string;
  body: string;
  createdAt: string;
  author: string;
  avatarUrl: string | null;
};

function CommentsDialog({
  open,
  proposal,
  onClose,
  onChanged,
}: {
  open: boolean;
  proposal: SignalProposal | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [comments, setComments] = useState<ProposalComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  const proposalId = proposal?.id ?? null;

  const load = useCallback(async () => {
    if (!proposalId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/signal-hub/proposals/${encodeURIComponent(proposalId)}/comments`, {
        method: "GET",
        headers: { "Cache-Control": "no-cache" },
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as { comments?: ProposalComment[] };
      setComments(Array.isArray(json.comments) ? json.comments : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load comments");
    } finally {
      setLoading(false);
    }
  }, [proposalId]);

  useEffect(() => {
    if (!open || !proposalId) return;
    setComments([]);
    setError(null);
    void load();
  }, [open, proposalId, load]);

  async function submit() {
    if (!proposalId) return;
    const text = body.trim();
    if (!text) return;
    setPosting(true);
    setError(null);
    try {
      const res = await fetch(`/api/signal-hub/proposals/${encodeURIComponent(proposalId)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `HTTP ${res.status}`);
      }
      setBody("");
      await load();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to post comment");
    } finally {
      setPosting(false);
    }
  }

  if (!open || !proposal) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center px-4">
      <button type="button" className="absolute inset-0 bg-black/70" aria-label="Close" onClick={onClose} />
      <div className="relative w-full max-w-2xl rounded-2xl border border-border/60 bg-background/95 backdrop-blur-xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              Discussion
            </div>
            <h2 className="mt-2 truncate text-xl font-bold tracking-tight">{proposal.name}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {proposal.comments} comments · {proposal.upvotes} upvotes
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-lg border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
              onClick={() => load()}
              disabled={loading}
            >
              {loading ? "loading…" : "refresh"}
            </button>
            <button
              type="button"
              className="rounded-lg border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
              onClick={onClose}
            >
              esc
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-3">
          <div className="grid gap-2">
            <div className="text-xs text-muted-foreground">Add a comment</div>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="min-h-[84px] w-full rounded-lg border border-border/50 bg-background/40 px-3 py-2 text-sm text-foreground"
              placeholder="Ask for an API surface, share a study link, or propose an acceptance test…"
            />
            <div className="flex items-center justify-between">
              <div className="text-[11px] text-muted-foreground font-mono">{Math.max(0, 2000 - body.length)} left</div>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-xl border border-primary/50 bg-primary/10 px-4 py-2 text-sm text-primary hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-60"
                onClick={submit}
                disabled={posting || !body.trim()}
              >
                {posting ? "posting…" : "post comment"}
              </button>
            </div>
          </div>

          {error ? (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">
              {error}
            </div>
          ) : null}

          <div className="mt-2 rounded-xl border border-border/50 bg-card/20 p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs text-muted-foreground">{comments.length ? "Newest first" : "No comments yet"}</div>
              <button
                type="button"
                className="rounded-lg border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
                onClick={() => load()}
                disabled={loading}
              >
                refresh
              </button>
            </div>
            <div className="mt-3 grid gap-3 max-h-[44vh] overflow-auto pr-1">
              {comments.map((c) => (
                <div key={c.id} className="rounded-lg border border-border/40 bg-background/30 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 text-xs text-muted-foreground">
                      <span className="font-mono text-foreground">{c.author}</span>{" "}
                      <span className="opacity-70">· {new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="mt-2 whitespace-pre-wrap text-sm text-foreground">{c.body}</div>
                </div>
              ))}
              {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SignalHubClient({
  proposals: allProposals,
  coreSignals,
}: {
  proposals: SignalProposal[];
  coreSignals: ReadonlyArray<{ name: string; category: string; version: string; maintainer: boolean }>;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"all" | SignalStatus>("all");
  const [category, setCategory] = useState<"all" | SignalCategory>("all");
  const [sortBy, setSortBy] = useState<"upvotes" | "comments" | "recent">("upvotes");
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsProposalId, setCommentsProposalId] = useState<string | null>(null);

  const commentsProposal = useMemo(
    () => (commentsProposalId ? allProposals.find((p) => p.id === commentsProposalId) ?? null : null),
    [commentsProposalId, allProposals],
  );

  const proposals = useMemo(() => {
    const filtered = allProposals.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (category !== "all" && p.category !== category) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "upvotes") return b.upvotes - a.upvotes;
      if (sortBy === "comments") return b.comments - a.comments;
      return new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime();
    });
  }, [allProposals, status, category, sortBy]);

  return (
    <>
      <SubmitProposalDialog
        open={open}
        onClose={() => setOpen(false)}
        onCreated={() => {
          router.refresh();
        }}
      />
      <CommentsDialog
        open={commentsOpen}
        proposal={commentsProposal}
        onClose={() => {
          setCommentsOpen(false);
          setCommentsProposalId(null);
        }}
        onChanged={() => router.refresh()}
      />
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
            onClick={() => setOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Submit proposal
          </button>
        </div>
      </header>

      {actionError ? (
        <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
          {actionError}
        </div>
      ) : null}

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
              {coreSignals.map((s) => (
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
            <ProposalCard
              key={p.id}
              proposal={p}
              busy={busyId === p.id}
              onToggleUpvote={async (proposal) => {
                setBusyId(proposal.id);
                setActionError(null);
                try {
                  const res = await fetch(`/api/signal-hub/proposals/${encodeURIComponent(proposal.id)}/upvote`, {
                    method: proposal.viewerHasUpvoted ? "DELETE" : "POST",
                  });
                  if (!res.ok) {
                    const t = await res.text().catch(() => "");
                    if (res.status === 401) throw new Error("Unauthorized");
                    throw new Error(t || `HTTP ${res.status}`);
                  }
                  router.refresh();
                } catch (e) {
                  const msg = e instanceof Error ? e.message : "Failed to upvote";
                  setActionError(msg.includes("Unauthorized") ? "Sign in to upvote proposals." : msg);
                } finally {
                  setBusyId(null);
                }
              }}
              onOpenComments={(proposal) => {
                setCommentsProposalId(proposal.id);
                setCommentsOpen(true);
                setActionError(null);
              }}
            />
          ))}
        </section>
      </div>
    </>
  );
}

