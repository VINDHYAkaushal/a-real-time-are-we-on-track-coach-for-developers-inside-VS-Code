"use client";

import { useMemo, useState } from "react";

type AdminUser = {
  id: string;
  username: string;
  name: string | null;
  email: string | null;
  githubId: string | null;
  avatarUrl: string | null;
  role: "USER" | "ADMIN";
  bannedAt: string | null;
  banReason: string | null;
  createdAt: string;
  counts: { proposals: number; comments: number; upvotes: number };
};

type ProposalComment = {
  id: string;
  body: string;
  createdAt: string;
  author: string;
  avatarUrl: string | null;
  proposal: { id: string; name: string };
};

type Proposal = {
  id: string;
  name: string;
  author: string;
  createdAt: string;
  lastUpdated: string;
  upvotes: number;
  comments: number;
};

function fmt(ts: string | null) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

export function AdminClient() {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(() => users.find((u) => u.id === selectedId) ?? null, [users, selectedId]);

  const [banReason, setBanReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const [modOpen, setModOpen] = useState(false);
  const [modComments, setModComments] = useState<ProposalComment[]>([]);
  const [modProposals, setModProposals] = useState<Proposal[]>([]);

  async function search() {
    const query = q.trim();
    if (!query) {
      setUsers([]);
      setSelectedId(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/search?q=${encodeURIComponent(query)}&take=20`, {
        headers: { "Cache-Control": "no-cache" },
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as { users?: AdminUser[] };
      const next = Array.isArray(json.users) ? json.users : [];
      setUsers(next);
      if (next.length && !selectedId) setSelectedId(next[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  async function banUser(id: string) {
    setBusy("ban");
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}/ban`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: banReason.trim() || undefined }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `HTTP ${res.status}`);
      }
      await search();
      setBanReason("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ban failed");
    } finally {
      setBusy(null);
    }
  }

  async function unbanUser(id: string) {
    setBusy("unban");
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}/unban`, { method: "POST" });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `HTTP ${res.status}`);
      }
      await search();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unban failed");
    } finally {
      setBusy(null);
    }
  }

  async function loadModerationPanels(user: AdminUser) {
    setBusy("load-mod");
    setError(null);
    setModComments([]);
    setModProposals([]);
    setModOpen(true);
    try {
      const [pRes, cRes] = await Promise.all([
        fetch(`/api/admin/users/${encodeURIComponent(user.id)}/proposals?take=50`, {
          headers: { "Cache-Control": "no-cache" },
        }),
        fetch(`/api/admin/users/${encodeURIComponent(user.id)}/comments?take=100`, {
          headers: { "Cache-Control": "no-cache" },
        }),
      ]);

      if (!pRes.ok) {
        const t = await pRes.text().catch(() => "");
        throw new Error(t || `HTTP ${pRes.status}`);
      }
      if (!cRes.ok) {
        const t = await cRes.text().catch(() => "");
        throw new Error(t || `HTTP ${cRes.status}`);
      }

      const pJson = (await pRes.json()) as { proposals?: Proposal[] };
      const cJson = (await cRes.json()) as { comments?: ProposalComment[] };
      setModProposals(Array.isArray(pJson.proposals) ? pJson.proposals : []);
      setModComments(Array.isArray(cJson.comments) ? cJson.comments : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load moderation data");
    } finally {
      setBusy(null);
    }
  }

  async function deleteProposal(id: string) {
    setBusy(`del-proposal:${id}`);
    setError(null);
    try {
      const res = await fetch(`/api/admin/signal-hub/proposals/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `HTTP ${res.status}`);
      }
      await search();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete proposal failed");
    } finally {
      setBusy(null);
    }
  }

  async function deleteComment(id: string) {
    setBusy(`del-comment:${id}`);
    setError(null);
    try {
      const res = await fetch(`/api/admin/signal-hub/comments/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `HTTP ${res.status}`);
      }
      setModComments((prev) => prev.filter((c) => c.id !== id));
      await search();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete comment failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-6">
      <header className="rounded-2xl border border-border/50 bg-card/20 p-6">
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">Admin</div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Moderation console</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Search users, ban/unban, and remove proposals/comments. Admin access is controlled by DB role plus
          <span className="font-mono"> ADMIN_GITHUB_LOGINS</span>.
        </p>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by username, email, name, or githubId…"
            className="w-full rounded-xl border border-border/50 bg-background/40 px-4 py-2 text-sm text-foreground"
            onKeyDown={(e) => {
              if (e.key === "Enter") void search();
            }}
          />
          <button
            type="button"
            onClick={() => void search()}
            disabled={loading}
            className="rounded-xl border border-primary/50 bg-primary/10 px-4 py-2 text-sm text-primary hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-60"
          >
            {loading ? "searching…" : "search"}
          </button>
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
            {error}
          </div>
        ) : null}
      </header>

      <div className="grid grid-cols-12 gap-6">
        <section className="col-span-12 lg:col-span-5 rounded-2xl border border-border/50 bg-card/20 p-5">
          <div className="flex items-center justify-between">
            <div className="text-xs text-muted-foreground">{users.length ? `${users.length} results` : "No results"}</div>
            <button
              type="button"
              className="rounded-lg border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
              onClick={() => void search()}
              disabled={loading}
            >
              refresh
            </button>
          </div>

          <div className="mt-4 grid gap-2">
            {users.map((u) => {
              const active = u.id === selectedId;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelectedId(u.id)}
                  className={[
                    "w-full rounded-xl border px-4 py-3 text-left transition-colors",
                    active
                      ? "border-primary/40 bg-primary/10"
                      : "border-border/50 bg-background/30 hover:border-primary/30 hover:bg-card/30",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">{u.username}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {u.email ?? "no email"} · role {u.role}
                      </div>
                    </div>
                    <div className="text-right text-[10px] text-muted-foreground font-mono">
                      {u.bannedAt ? "BANNED" : "OK"}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="col-span-12 lg:col-span-7 rounded-2xl border border-border/50 bg-card/20 p-5">
          {!selected ? (
            <div className="text-sm text-muted-foreground">Pick a user to view details.</div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
                    User
                  </div>
                  <h2 className="mt-2 truncate text-xl font-bold tracking-tight">{selected.username}</h2>
                  <div className="mt-2 text-sm text-muted-foreground">
                    {selected.name ?? "—"} · {selected.email ?? "—"} · githubId {selected.githubId ?? "—"}
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    created {fmt(selected.createdAt)} · role <span className="font-mono">{selected.role}</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="text-xs text-muted-foreground font-mono">
                    proposals {selected.counts.proposals} · comments {selected.counts.comments} · upvotes{" "}
                    {selected.counts.upvotes}
                  </div>
                  <div className="flex items-center gap-2">
                    {selected.bannedAt ? (
                      <button
                        type="button"
                        onClick={() => void unbanUser(selected.id)}
                        disabled={busy === "unban"}
                        className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-2 text-sm text-primary hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-60"
                      >
                        {busy === "unban" ? "unbanning…" : "unban"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void banUser(selected.id)}
                        disabled={busy === "ban"}
                        className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-200 hover:bg-red-500 hover:text-white transition-colors disabled:opacity-60"
                      >
                        {busy === "ban" ? "banning…" : "ban"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void loadModerationPanels(selected)}
                      disabled={!!busy && !busy.startsWith("del-")}
                      className="rounded-xl border border-border/50 bg-card/40 px-4 py-2 text-sm text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors disabled:opacity-60"
                    >
                      moderate
                    </button>
                  </div>
                </div>
              </div>

              {selected.bannedAt ? (
                <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
                  <div className="font-semibold">Banned</div>
                  <div className="mt-1 text-xs text-red-200/80">
                    since {fmt(selected.bannedAt)} {selected.banReason ? `· ${selected.banReason}` : ""}
                  </div>
                </div>
              ) : null}

              <div className="mt-5 grid gap-3">
                <label className="grid gap-2">
                  <div className="text-xs text-muted-foreground">Ban reason (optional)</div>
                  <input
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    className="w-full rounded-xl border border-border/50 bg-background/40 px-4 py-2 text-sm text-foreground"
                    placeholder="e.g. spam / harassment / doxxing"
                    disabled={!!selected.bannedAt}
                  />
                </label>
              </div>

              {modOpen ? (
                <div className="mt-6 rounded-2xl border border-border/50 bg-background/30 p-5">
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
                      Moderation
                    </div>
                    <button
                      type="button"
                      className="rounded-lg border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
                      onClick={() => setModOpen(false)}
                    >
                      close
                    </button>
                  </div>

                  <div className="mt-4 grid gap-6">
                    <div>
                      <div className="text-xs text-muted-foreground">Recent proposals (manual delete)</div>
                      <div className="mt-2 grid gap-2">
                        {modProposals.length ? (
                          modProposals.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-card/20 px-4 py-3"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
                                <div className="text-xs text-muted-foreground font-mono">
                                  {p.upvotes} upvotes · {p.comments} comments · updated {p.lastUpdated}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => void deleteProposal(p.id)}
                                disabled={busy === `del-proposal:${p.id}`}
                                className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500 hover:text-white transition-colors disabled:opacity-60 font-mono"
                              >
                                {busy === `del-proposal:${p.id}` ? "deleting…" : "delete"}
                              </button>
                            </div>
                          ))
                        ) : (
                          <div className="text-sm text-muted-foreground">No proposals found.</div>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-muted-foreground">Recent comments (manual delete)</div>
                      <div className="mt-2 grid gap-2">
                        {modComments.length ? (
                          modComments.map((c) => (
                            <div key={c.id} className="rounded-xl border border-border/50 bg-card/20 p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 text-xs text-muted-foreground">
                                  <span className="font-mono text-foreground">{c.author}</span> · {fmt(c.createdAt)}
                                  <span className="text-muted-foreground/50"> · </span>
                                  <span className="text-muted-foreground">
                                    on <span className="font-mono">{c.proposal.name}</span>
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void deleteComment(c.id)}
                                  disabled={busy === `del-comment:${c.id}`}
                                  className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500 hover:text-white transition-colors disabled:opacity-60 font-mono"
                                >
                                  {busy === `del-comment:${c.id}` ? "deleting…" : "delete"}
                                </button>
                              </div>
                              <div className="mt-2 whitespace-pre-wrap text-sm text-foreground">{c.body}</div>
                            </div>
                          ))
                        ) : (
                          <div className="text-sm text-muted-foreground">No recent comments found.</div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

