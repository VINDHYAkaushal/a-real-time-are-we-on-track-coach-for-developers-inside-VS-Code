"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type JobRow = {
  id: string;
  title: string;
  location: string | null;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  applicantCount: number;
};

export function JobsPanel(props: { onReviewJob?: (jobId: string) => void } = {}) {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [createState, setCreateState] = useState<"idle" | "creating" | "error">("idle");

  async function load() {
    setLoading(true);
    const res = await fetch("/api/company/jobs");
    const json = await res.json();
    setJobs(Array.isArray(json) ? (json as JobRow[]) : []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
        <div className="text-xs font-semibold tracking-widest text-white/55">POST A ROLE</div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="text-xs font-semibold tracking-widest text-white/55">TITLE</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Senior Fullstack Engineer"
              className="mt-2 w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
            />
          </div>
          <div>
            <label className="text-xs font-semibold tracking-widest text-white/55">LOCATION (OPTIONAL)</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Remote / SF"
              className="mt-2 w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-semibold tracking-widest text-white/55">DESCRIPTION (OPTIONAL)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What are you building? What should candidates have shipped?"
              className="mt-2 h-28 w-full resize-none rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
            />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            disabled={createState === "creating" || !title.trim()}
            className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
            onClick={async () => {
              try {
                setCreateState("creating");
                const res = await fetch("/api/company/jobs", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                    title,
                    location: location || undefined,
                    description: description || undefined,
                    active: true,
                  }),
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json?.error ?? "Failed");
                setTitle("");
                setLocation("");
                setDescription("");
                setCreateState("idle");
                await load();
              } catch {
                setCreateState("error");
                setTimeout(() => setCreateState("idle"), 1200);
              }
            }}
          >
            {createState === "creating" ? "Posting…" : createState === "error" ? "Failed" : "Post job"}
          </button>
          <Link className="text-sm font-semibold text-white/70 hover:text-white" href="/jobs" target="_blank">
            View public board →
          </Link>
        </div>
      </div>

      <details className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
        <summary className="flex cursor-pointer list-none items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold tracking-widest text-white/55">JOBS</div>
            <div className="mt-2 text-sm text-white/65">Applications are scoped to your company workspace.</div>
          </div>
          <button
            type="button"
            className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
            onClick={(e) => {
              e.preventDefault();
              void load();
            }}
          >
            Refresh
          </button>
        </summary>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="text-left text-xs font-semibold tracking-widest text-white/55">
              <tr>
                <th className="py-2 pr-4">ROLE</th>
                <th className="py-2 pr-4">LOCATION</th>
                <th className="py-2 pr-4">APPLICANTS</th>
                <th className="py-2 pr-2">LINKS</th>
              </tr>
            </thead>
            <tbody className="text-white/85">
              {loading ? (
                <tr>
                  <td className="py-4 text-white/60" colSpan={4}>
                    Loading…
                  </td>
                </tr>
              ) : jobs.length ? (
                jobs.map((j) => (
                  <tr key={j.id} className="border-t border-white/10">
                    <td className="py-3 pr-4">
                      <div className="font-semibold">{j.title}</div>
                      <div className="mt-1 text-xs text-white/45">{new Date(j.updatedAt).toLocaleDateString()}</div>
                    </td>
                    <td className="py-3 pr-4 text-white/65">{j.location ?? "—"}</td>
                    <td className="py-3 pr-4">
                      <span className="font-semibold">{j.applicantCount}</span>
                    </td>
                    <td className="py-3 pr-2">
                      <div className="flex flex-wrap gap-2">
                        {props.onReviewJob ? (
                          <button
                            type="button"
                            className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
                            onClick={() => props.onReviewJob?.(j.id)}
                          >
                            Review
                          </button>
                        ) : (
                          <Link
                            className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
                            href={`/recruiter/jobs/${encodeURIComponent(j.id)}`}
                          >
                            Review
                          </Link>
                        )}
                        <Link
                          className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
                          href={`/jobs/${encodeURIComponent(j.id)}`}
                          target="_blank"
                        >
                          Public
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="py-6 text-white/60" colSpan={4}>
                    No jobs yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

