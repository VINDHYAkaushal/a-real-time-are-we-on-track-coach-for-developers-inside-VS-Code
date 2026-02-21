"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Job = {
  id: string;
  title: string;
  location: string | null;
  active: boolean;
  updatedAt: string;
  company: { id: string; name: string; slug: string };
  applicantCount: number;
};

type Application = {
  id: string;
  username: string;
  stage: string;
  email: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

const STAGES = [
  "inbox",
  "reviewing",
  "shortlist",
  "interview",
  "offer",
  "reject",
] as const;

export function JobApplicants(props: {
  jobId: string;
  variant?: "page" | "section";
  resumeHref?: string;
  resumeLabel?: string;
}) {
  const [job, setJob] = useState<Job | null>(null);
  const [rows, setRows] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<string>("");
  const [q, setQ] = useState("");
  const variant = props.variant ?? "page";
  const resumeHref = props.resumeHref ?? `/recruiter/jobs/${encodeURIComponent(props.jobId)}/resume`;
  const resumeLabel = props.resumeLabel ?? "View resume →";

  const apiUrl = useMemo(() => {
    const stageParam = stage ? `&stage=${encodeURIComponent(stage)}` : "";
    return `/api/company/jobs/${encodeURIComponent(props.jobId)}/applications?q=${encodeURIComponent(q)}${stageParam}`;
  }, [props.jobId, q, stage]);

  async function load() {
    setLoading(true);
    const res = await fetch(apiUrl);
    const json = await res.json();
    setJob(json?.job ?? null);
    setRows(Array.isArray(json?.applications) ? (json.applications as Application[]) : []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiUrl]);

  const ResumeLink =
    resumeHref.startsWith("#") ? (
      <a
        href={resumeHref}
        className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
      >
        {resumeLabel}
      </a>
    ) : (
      <Link
        href={resumeHref}
        className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
      >
        {resumeLabel}
      </Link>
    );

  const inner = (
    <>
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{job ? job.title : "Applicants"}</h1>
          <div className="mt-2 text-sm text-white/60">
            {job ? (
              <>
                {job.company.name} · <span className="text-white/80">{job.applicantCount}</span> applicant
                {job.applicantCount === 1 ? "" : "s"}
              </>
            ) : (
              "Loading…"
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {ResumeLink}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search username / email / note"
            className="w-full rounded-full border border-white/12 bg-black/40 px-4 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20 sm:w-[320px]"
          />
          <select
            className="rounded-full border border-white/12 bg-black/40 px-3 py-2 text-xs font-semibold text-white/85"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          >
            <option value="">All stages</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </header>

      <section className="mt-8 rounded-2xl border border-white/12 bg-white/[0.03] p-5">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="text-left text-xs font-semibold tracking-widest text-white/55">
              <tr>
                <th className="py-2 pr-4">CANDIDATE</th>
                <th className="py-2 pr-4">CONTACT</th>
                <th className="py-2 pr-4">NOTE</th>
                <th className="py-2 pr-4">UPDATED</th>
                <th className="py-2 pr-2">STAGE</th>
              </tr>
            </thead>
            <tbody className="text-white/85">
              {loading ? (
                <tr>
                  <td className="py-4 text-white/60" colSpan={5}>
                    Loading…
                  </td>
                </tr>
              ) : rows.length ? (
                rows.map((r) => {
                  const notePreview = (r.note ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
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
                      </td>
                      <td className="py-3 pr-4 text-white/65">{r.email ?? "—"}</td>
                      <td className="py-3 pr-4 text-white/60">
                        {notePreview ? (
                          <span title={r.note ?? undefined}>
                            {notePreview}
                            {(r.note ?? "").trim().length > notePreview.length ? "…" : ""}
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
                            await fetch(`/api/company/applications/${encodeURIComponent(r.id)}/stage`, {
                              method: "PATCH",
                              headers: { "content-type": "application/json" },
                              body: JSON.stringify({ stage: next }),
                            });
                            await load();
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
                  <td className="py-6 text-white/60" colSpan={5}>
                    No applications yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );

  if (variant === "section") return <div className="text-white">{inner}</div>;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />
      <main className="relative mx-auto w-full max-w-6xl px-6 py-12">{inner}</main>
    </div>
  );
}

