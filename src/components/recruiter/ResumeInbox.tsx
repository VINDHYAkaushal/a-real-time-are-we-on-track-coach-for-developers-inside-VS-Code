"use client";

import { useEffect, useMemo, useState } from "react";
import type { PutBlobResult } from "@vercel/blob";
import { upload } from "@vercel/blob/client";

type InboxItem = {
  id: string;
  status: string;
  createdAt: string;
  reviewedAt: string | null;
  blob: {
    pathname: string;
    url: string;
    downloadUrl: string;
    originalFilename: string;
    contentType: string;
    sizeBytes: number;
  };
  displayName: string | null;
  githubLogin: string | null;
  email: string | null;
  note: string | null;
  detected: unknown;
};

type Detected = { githubLogin?: string; emails: string[]; skills: string[] };

const SKILLS = [
  "react",
  "next.js",
  "typescript",
  "javascript",
  "node",
  "python",
  "go",
  "rust",
  "java",
  "kubernetes",
  "docker",
  "aws",
  "gcp",
  "postgres",
  "prisma",
  "tailwind",
] as const;

function detectFromText(text: string): Detected {
  const lower = text.toLowerCase();
  const emailMatches = Array.from(lower.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g)).map((m) => m[0]);
  const emails = Array.from(new Set(emailMatches)).slice(0, 5);
  const ghUrl = Array.from(lower.matchAll(/github\.com\/([a-z0-9-]{1,39})/g))
    .map((m) => m[1])
    .find(Boolean);
  const skills = SKILLS.filter((s) => lower.includes(s)).slice(0, 12);
  return { githubLogin: ghUrl, emails, skills: skills as string[] };
}

async function extractTextFromPdf(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  let all = "";
  for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    all +=
      tc.items
        // @ts-expect-error pdfjs item typing
        .map((it) => (typeof it.str === "string" ? it.str : ""))
        .join(" ") + "\n";
  }
  return all;
}

export function ResumeInbox() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"idle" | "uploading" | "creating" | "error">("idle");
  const [file, setFile] = useState<File | null>(null);

  const uploadPathPrefix = useMemo(() => (companyId ? `resumes/inbox/${companyId}/` : null), [companyId]);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/company/resume-inbox?status=inbox");
    const json = await res.json();
    setItems(Array.isArray(json?.items) ? (json.items as InboxItem[]) : []);
    setLoading(false);
  }

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/company/me");
      const json = await res.json();
      const id = json?.membership?.company?.id;
      setCompanyId(typeof id === "string" ? id : null);
    })().catch(() => setCompanyId(null));
  }, []);

  useEffect(() => {
    void load();
  }, []);

  async function accept(id: string) {
    await fetch(`/api/company/resume-inbox/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "accept" }),
    });
    await load();
  }

  async function reject(id: string) {
    await fetch(`/api/company/resume-inbox/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "reject" }),
    });
    await load();
  }

  return (
    <section className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-xs font-semibold tracking-widest text-white/55">RESUME INBOX</div>
          <div className="mt-2 text-sm text-white/65">
            Upload a PDF, scroll, preview, then decide: <span className="text-white/80">Add to cards</span> or{" "}
            <span className="text-white/80">Reject</span>.
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-white/80 file:mr-4 file:rounded-full file:border-0 file:bg-white file:px-4 file:py-2 file:text-sm file:font-semibold file:text-black hover:file:bg-zinc-200 sm:w-[360px]"
          />
          <button
            type="button"
            disabled={!file || !uploadPathPrefix || busy === "uploading" || busy === "creating"}
            className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
            onClick={async () => {
              if (!file || !uploadPathPrefix) return;
              try {
                setBusy("uploading");
                const text = await extractTextFromPdf(file);
                const detected = detectFromText(text);

                const result: PutBlobResult = await upload(`${uploadPathPrefix}${file.name}`, file, {
                  access: "private",
                  handleUploadUrl: "/api/recruiter/resume/upload",
                  clientPayload: JSON.stringify({ mode: "inbox" }),
                });

                setBusy("creating");
                const createRes = await fetch("/api/company/resume-inbox", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                    blob: {
                      pathname: result.pathname,
                      url: result.url,
                      downloadUrl: result.downloadUrl,
                      originalFilename: file.name,
                      contentType: file.type || "application/pdf",
                      sizeBytes: file.size,
                    },
                    detected,
                    extractedText: { textPreview: text.slice(0, 2000) },
                    githubLogin: detected.githubLogin,
                    email: detected.emails[0] ?? null,
                  }),
                });
                const json = await createRes.json();
                if (!createRes.ok) throw new Error(json?.error ?? "Failed");

                setFile(null);
                setBusy("idle");
                await load();
              } catch {
                setBusy("error");
                setTimeout(() => setBusy("idle"), 1200);
              }
            }}
          >
            {busy === "uploading" ? "Uploading…" : busy === "creating" ? "Saving…" : busy === "error" ? "Failed" : "Upload"}
          </button>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="text-sm text-white/60">Loading…</div>
        ) : items.length ? (
          items.map((it) => {
            const d = (it.detected ?? null) as Detected | null;
            return (
              <div key={it.id} className="rounded-2xl border border-white/12 bg-black/30 p-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <div className="text-sm font-semibold">{it.blob.originalFilename}</div>
                    <div className="mt-1 text-xs text-white/45">
                      {new Date(it.createdAt).toLocaleString()} · {(it.blob.sizeBytes / 1024).toFixed(0)} KB
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {d?.githubLogin ? (
                        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80">
                          GitHub: {d.githubLogin}
                        </span>
                      ) : null}
                      {Array.isArray(d?.emails)
                        ? d!.emails.map((e) => (
                            <span
                              key={e}
                              className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80"
                            >
                              {e}
                            </span>
                          ))
                        : null}
                      {Array.isArray(d?.skills)
                        ? d!.skills.slice(0, 8).map((s) => (
                            <span
                              key={s}
                              className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/70"
                            >
                              {s}
                            </span>
                          ))
                        : null}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <a
                      href={it.blob.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
                    >
                      Open PDF →
                    </a>
                    <button
                      type="button"
                      onClick={() => void accept(it.id)}
                      className="inline-flex items-center justify-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
                    >
                      Add to cards
                    </button>
                    <button
                      type="button"
                      onClick={() => void reject(it.id)}
                      className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
                    >
                      Reject
                    </button>
                  </div>
                </div>

                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-semibold text-white/80 hover:text-white">
                    Preview
                  </summary>
                  <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-black/20">
                    <iframe title={`preview-${it.id}`} src={it.blob.downloadUrl} className="h-[720px] w-full" />
                  </div>
                </details>
              </div>
            );
          })
        ) : (
          <div className="text-sm text-white/55">No resumes in inbox yet.</div>
        )}
      </div>
    </section>
  );
}

