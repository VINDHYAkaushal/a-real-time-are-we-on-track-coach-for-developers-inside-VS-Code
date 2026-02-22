"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { JobsPanel } from "@/components/recruiter/JobsPanel";
import { JobApplicants } from "@/components/recruiter/JobApplicants";
import { ResumeViewer } from "@/components/recruiter/ResumeViewer";
import { ResumeInbox } from "@/components/recruiter/ResumeInbox";

type CompanyInfo = { id: string; name: string; slug: string; role: string };
type Candidate = {
  id: string;
  username: string;
  stage: string;
  source: string;
  notes?: string | null;
  tags?: unknown;
  updatedAt: string;
  addedAt: string;
  snapshot: null | {
    computedAt: string;
    buildScore: number;
    subScores: unknown;
    languageMix: unknown;
  };
};

const STAGES = [
  "inbox",
  "reviewing",
  "shortlist",
  "interview",
  "offer",
  "reject",
] as const;

export function RecruiterDashboard(props: { company: CompanyInfo }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const jobIdParam = searchParams?.get("job");
  const inJobWorkspace = Boolean(jobIdParam);
  const tabParam = (searchParams?.get("tab") ?? "").trim().toLowerCase();
  const tab: "jobs" | "inbox" | "candidates" = inJobWorkspace
    ? "jobs"
    : tabParam === "candidates"
      ? "candidates"
      : tabParam === "jobs"
        ? "jobs"
        : "inbox";

  const [stage, setStage] = useState<string>("inbox");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);

  const [usernameOrUrl, setUsernameOrUrl] = useState("");
  const [addState, setAddState] = useState<"idle" | "adding" | "error">("idle");

  const [stats, setStats] = useState<null | {
    stages: Record<string, number>;
    topLanguages: { name: string; count: number }[];
  }>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [askState, setAskState] = useState<"idle" | "asking" | "error">("idle");

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/company/candidates?stage=${encodeURIComponent(stage)}&q=${encodeURIComponent(q)}`);
    const json = await res.json();
    setRows(Array.isArray(json) ? (json as Candidate[]) : []);
    setLoading(false);
  }

  async function loadStats() {
    const res = await fetch("/api/company/stats");
    const json = await res.json();
    setStats(
      json && typeof json === "object"
        ? (json as { stages: Record<string, number>; topLanguages: { name: string; count: number }[] })
        : null,
    );
  }

  useEffect(() => {
    if (tab !== "candidates") return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, tab]);

  useEffect(() => {
    if (tab !== "candidates") return;
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, tab]);

  useEffect(() => {
    void loadStats();
  }, []);

  const intakeUrl = useMemo(() => `/c/${props.company.slug}`, [props.company.slug]);

  useEffect(() => {
    try {
      if (inJobWorkspace && jobIdParam) {
        localStorage.setItem("recruiter:lastView", "job");
        localStorage.setItem("recruiter:lastJobId", jobIdParam);
      } else {
        localStorage.setItem("recruiter:lastView", tab);
      }
    } catch {
      // ignore
    }
  }, [inJobWorkspace, jobIdParam, tab]);

  function openJob(jobId: string) {
    try {
      localStorage.setItem("recruiter:lastJobId", jobId);
      localStorage.setItem("recruiter:lastView", "job");
    } catch {
      // ignore
    }
    router.push(`/recruiter?tab=jobs&job=${encodeURIComponent(jobId)}`);
  }

  function closeJob() {
    router.push("/recruiter?tab=jobs");
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main id="top" className="relative mx-auto w-full max-w-7xl px-6 py-12">
        <div className="flex flex-col gap-8">
          <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER</div>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">
                {props.company.name}
              </h1>
              <div className="mt-2 text-sm text-white/60">
                Public intake: <span className="text-white/80">{intakeUrl}</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs font-semibold text-white/75 hover:border-white/25 hover:bg-white/10 hover:text-white"
                  href="/jobs"
                  target="_blank"
                  rel="noreferrer"
                >
                  View public jobs →
                </a>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.03] p-1 text-xs font-semibold">
                <button
                  type="button"
                  className={[
                    "rounded-full px-3 py-1",
                    tab === "jobs" ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/10 hover:text-white",
                  ].join(" ")}
                  onClick={() => router.push(inJobWorkspace && jobIdParam ? `/recruiter?tab=jobs&job=${encodeURIComponent(jobIdParam)}` : "/recruiter?tab=jobs")}
                >
                  Jobs
                </button>
                <button
                  type="button"
                  className={[
                    "rounded-full px-3 py-1",
                    tab === "inbox" ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/10 hover:text-white",
                  ].join(" ")}
                  onClick={() => router.push("/recruiter?tab=inbox")}
                >
                  Inbox
                </button>
                <button
                  type="button"
                  className={[
                    "rounded-full px-3 py-1",
                    tab === "candidates"
                      ? "bg-white/10 text-white"
                      : "text-white/70 hover:bg-white/10 hover:text-white",
                  ].join(" ")}
                  onClick={() => router.push("/recruiter?tab=candidates")}
                >
                  Candidates
                </button>
              </div>
              {inJobWorkspace ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-white/12 bg-white/[0.03] px-3 py-1 text-xs font-semibold text-white/70">
                    Job workspace
                  </span>
                  <button
                    type="button"
                    onClick={closeJob}
                    className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
                  >
                    ← Back to Jobs
                  </button>
                </div>
              ) : null}
            </div>

            {!inJobWorkspace && tab === "candidates" ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  value={usernameOrUrl}
                  onChange={(e) => setUsernameOrUrl(e.target.value)}
                  placeholder="Add candidate: username or link"
                  className="w-full rounded-full border border-white/12 bg-black/40 px-4 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20 sm:w-[340px]"
                />
                <button
                  type="button"
                  disabled={addState === "adding" || !usernameOrUrl.trim()}
                  className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
                  onClick={async () => {
                    try {
                      setAddState("adding");
                      const res = await fetch("/api/company/candidates", {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({ usernameOrUrl }),
                      });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json?.error ?? "Failed");
                      setUsernameOrUrl("");
                      setAddState("idle");
                      await load();
                      await loadStats();
                    } catch {
                      setAddState("error");
                      setTimeout(() => setAddState("idle"), 1000);
                    }
                  }}
                >
                  {addState === "adding" ? "Adding…" : addState === "error" ? "Failed" : "Add"}
                </button>
              </div>
            ) : null}
          </header>

          {tab === "jobs" ? (
            <div className="flex flex-col gap-12">
              {inJobWorkspace && jobIdParam ? (
                <section id="job" className="scroll-mt-28">
                  <div className="flex flex-col gap-12">
                    <JobApplicants
                      jobId={jobIdParam}
                      variant="section"
                      resumeHref="#resume"
                      resumeLabel="Resume analysis ↓"
                    />

                    <section id="resume" className="scroll-mt-28">
                      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                        <div>
                          <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER</div>
                          <h2 className="mt-2 text-2xl font-semibold tracking-tight">Resume analysis</h2>
                          <div className="mt-2 text-sm text-white/60">
                            Upload a PDF, review extracted evidence, then add it to this job.
                          </div>
                        </div>
                        <a
                          href="#top"
                          className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
                        >
                          Back to top ↑
                        </a>
                      </div>

                      <div className="mt-6">
                        <ResumeViewer jobId={jobIdParam} />
                      </div>
                    </section>
                  </div>
                </section>
              ) : (
                <section id="jobs" className="scroll-mt-28">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER</div>
                      <h2 className="mt-2 text-2xl font-semibold tracking-tight">Jobs</h2>
                      <div className="mt-2 text-sm text-white/60">Post roles and share job boards.</div>
                    </div>
                  </div>
                  <div className="mt-6">
                    <JobsPanel onReviewJob={(id) => openJob(id)} />
                  </div>
                </section>
              )}
            </div>
          ) : tab === "inbox" ? (
            <section id="inbox" className="scroll-mt-28">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER</div>
                  <h2 className="mt-2 text-2xl font-semibold tracking-tight">Inbox</h2>
                  <div className="mt-2 text-sm text-white/60">Upload resumes, preview, analyze, and decide.</div>
                </div>
              </div>
              <div className="mt-6">
                <ResumeInbox />
              </div>
            </section>
          ) : (
            <>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER</div>
                  <h2 className="mt-2 text-2xl font-semibold tracking-tight">Candidates</h2>
                  <div className="mt-2 text-sm text-white/60">Company-wide pool and stages.</div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <div className="flex flex-col gap-4 rounded-2xl border border-white/12 bg-white/[0.03] p-5">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <span className="text-xs font-semibold tracking-widest text-white/55">STAGE</span>
                      <select
                        className="rounded-full border border-white/12 bg-black/40 px-3 py-2 text-xs font-semibold text-white/85"
                        value={stage}
                        onChange={(e) => setStage(e.target.value)}
                      >
                        {STAGES.map((s) => (
                          <option key={s} value={s}>
                            {s.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>

                    <input
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Search username / notes"
                      className="w-full rounded-full border border-white/12 bg-black/40 px-4 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20 md:w-[280px]"
                    />
                  </div>

                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead className="text-left text-xs font-semibold tracking-widest text-white/55">
                        <tr>
                          <th className="py-2 pr-4">CANDIDATE</th>
                          <th className="py-2 pr-4">SCORE</th>
                          <th className="py-2 pr-4">TOP LANGS</th>
                          <th className="py-2 pr-4">NOTES</th>
                          <th className="py-2 pr-4">UPDATED</th>
                          <th className="py-2 pr-2">STAGE</th>
                        </tr>
                      </thead>
                      <tbody className="text-white/85">
                        {loading ? (
                          <tr>
                            <td className="py-4 text-white/60" colSpan={6}>
                              Loading…
                            </td>
                          </tr>
                        ) : rows.length ? (
                          rows.map((r) => {
                            const mix = r.snapshot?.languageMix as unknown;
                            const langs =
                              Array.isArray(mix) ? (mix as { name: string }[]).slice(0, 3).map((x) => x.name) : [];
                            const score = r.snapshot?.buildScore ?? null;
                            const notesPreview = (r.notes ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
                            return (
                              <tr key={r.id} className="border-t border-white/10">
                                <td className="py-3 pr-4">
                                  <a
                                    className="font-semibold text-white hover:text-white/80"
                                    href={`/${r.username}`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {r.username}
                                  </a>
                                  <div className="mt-1 text-xs text-white/45">{r.source}</div>
                                </td>
                                <td className="py-3 pr-4">
                                  {score === null ? (
                                    <span className="text-white/45">pending</span>
                                  ) : (
                                    <span className="font-semibold">{score}</span>
                                  )}
                                </td>
                                <td className="py-3 pr-4 text-white/65">{langs.length ? langs.join(", ") : "—"}</td>
                                <td className="py-3 pr-4 text-white/60">
                                  {notesPreview ? (
                                    <span title={r.notes ?? undefined}>
                                      {notesPreview}
                                      {(r.notes ?? "").trim().length > notesPreview.length ? "…" : ""}
                                    </span>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                                <td className="py-3 pr-4 text-white/55">{new Date(r.updatedAt).toLocaleDateString()}</td>
                                <td className="py-3 pr-2">
                                  <select
                                    className="rounded-full border border-white/12 bg-black/40 px-3 py-1 text-xs font-semibold text-white/85"
                                    value={r.stage}
                                    onChange={async (e) => {
                                      const next = e.target.value;
                                      await fetch(`/api/company/candidates/${r.id}/stage`, {
                                        method: "PATCH",
                                        headers: { "content-type": "application/json" },
                                        body: JSON.stringify({ stage: next }),
                                      });
                                      await load();
                                      await loadStats();
                                    }}
                                  >
                                    {STAGES.map((s) => (
                                      <option key={s} value={s}>
                                        {s}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td className="py-6 text-white/60" colSpan={6}>
                              No candidates in this stage yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4">
                <div className="flex flex-col gap-6">
                  <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
                    <div className="text-xs font-semibold tracking-widest text-white/55">INSIGHTS</div>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      {STAGES.map((s) => (
                        <div key={s} className="rounded-xl border border-white/10 bg-black/30 p-3">
                          <div className="text-[11px] font-semibold tracking-widest text-white/55">
                            {s.toUpperCase()}
                          </div>
                          <div className="mt-1 text-xl font-semibold">{stats?.stages?.[s] ?? 0}</div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-6 text-xs font-semibold tracking-widest text-white/55">TOP LANGUAGES</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(stats?.topLanguages ?? []).slice(0, 8).map((x) => (
                        <span
                          key={x.name}
                          className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs text-white/75"
                        >
                          {x.name} · {x.count}
                        </span>
                      ))}
                      {!stats?.topLanguages?.length ? <span className="text-sm text-white/45">—</span> : null}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
                    <div className="text-xs font-semibold tracking-widest text-white/55">ASK</div>
                    <div className="mt-3 text-sm text-white/65">
                      Ask for a summary of your pool. (LLM optional; returns computed stats if no API key.)
                    </div>
                    <textarea
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Who are the most consistent candidates in shortlist? Summarize top stacks."
                      className="mt-4 h-24 w-full resize-none rounded-2xl border border-white/12 bg-black/40 p-4 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
                    />
                    <div className="mt-3 flex items-center gap-3">
                      <button
                        type="button"
                        disabled={askState === "asking" || !question.trim()}
                        className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
                        onClick={async () => {
                          try {
                            setAskState("asking");
                            setAnswer(null);
                            const res = await fetch("/api/company/llm", {
                              method: "POST",
                              headers: { "content-type": "application/json" },
                              body: JSON.stringify({ question }),
                            });
                            const json = await res.json();
                            if (!res.ok) throw new Error(json?.error ?? "Failed");
                            setAnswer(json.answer ?? null);
                            setAskState("idle");
                          } catch {
                            setAskState("error");
                            setTimeout(() => setAskState("idle"), 1200);
                          }
                        }}
                      >
                        {askState === "asking" ? "Thinking…" : askState === "error" ? "Failed" : "Ask"}
                      </button>
                    </div>

                    {answer ? (
                      <div className="mt-4 whitespace-pre-wrap rounded-2xl border border-white/10 bg-black/30 p-4 text-sm text-white/75">
                        {answer}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

