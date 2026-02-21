"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PutBlobResult } from "@vercel/blob";
import { upload } from "@vercel/blob/client";

type Detected = {
  githubLogin?: string;
  emails: string[];
  skills: string[];
};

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

  const emailMatches = Array.from(
    lower.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g),
  ).map((m) => m[0]);
  const emails = Array.from(new Set(emailMatches)).slice(0, 5);

  // github.com/<login>
  const ghUrl = Array.from(lower.matchAll(/github\.com\/([a-z0-9-]{1,39})/g))
    .map((m) => m[1])
    .find(Boolean);

  const skills = SKILLS.filter((s) => lower.includes(s)).slice(0, 12);

  return { githubLogin: ghUrl, emails, skills: skills as string[] };
}

export function ResumeViewer(props: { jobId: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [blob, setBlob] = useState<PutBlobResult | null>(null);
  const [scale, setScale] = useState(1.25);
  const [busy, setBusy] = useState<"idle" | "uploading" | "rendering" | "adding" | "error">("idle");
  const [detected, setDetected] = useState<Detected>({ emails: [], skills: [] });
  const [displayName, setDisplayName] = useState("");
  const [githubLogin, setGithubLogin] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");

  const pagesRef = useRef<HTMLDivElement>(null);
  const renderToken = useRef(0);

  const uploadPathPrefix = useMemo(() => `resumes/${props.jobId}/`, [props.jobId]);

  useEffect(() => {
    if (!file) return;
    setBusy("rendering");
    const token = ++renderToken.current;
    const currentFile = file;

    async function run() {
      // Dynamic import to avoid bundling PDF.js server-side.
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();

      const buf = await currentFile.arrayBuffer();
      const doc = await pdfjs.getDocument({ data: buf }).promise;

      // Extract text for quick signal detection (no overlay yet).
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
      const d = detectFromText(all);
      setDetected(d);
      if (!githubLogin && d.githubLogin) setGithubLogin(d.githubLogin);
      if (!email && d.emails[0]) setEmail(d.emails[0]);

      const root = pagesRef.current;
      if (!root) return;
      root.innerHTML = "";

      for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
        if (renderToken.current !== token) return;

        const page = await doc.getPage(pageNum);
        const viewport = page.getViewport({ scale });

        const pageWrap = document.createElement("div");
        pageWrap.className =
          "relative mx-auto mb-6 w-full max-w-3xl overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]";

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.className = "block w-full";
        pageWrap.appendChild(canvas);

        const meta = document.createElement("div");
        meta.className =
          "absolute left-3 top-3 rounded-full border border-white/15 bg-black/40 px-2 py-1 text-[10px] font-semibold tracking-widest text-white/75";
        meta.textContent = `PAGE ${pageNum}`;
        pageWrap.appendChild(meta);

        root.appendChild(pageWrap);

        if (!context) continue;
        await page.render({ canvasContext: context, canvas, viewport }).promise;
      }

      setBusy("idle");
    }

    run().catch(() => setBusy("error"));
  }, [file, scale, props.jobId, githubLogin, email]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section className="lg:col-span-8">
        <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-white/80 file:mr-4 file:rounded-full file:border-0 file:bg-white file:px-4 file:py-2 file:text-sm file:font-semibold file:text-black hover:file:bg-zinc-200"
              />
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold tracking-widest text-white/55">ZOOM</span>
                <input
                  type="range"
                  min={0.8}
                  max={2.0}
                  step={0.05}
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                />
                <span className="text-xs text-white/70">{Math.round(scale * 100)}%</span>
              </div>
            </div>

            <button
              type="button"
              disabled={!file || busy === "uploading"}
              className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
              onClick={async () => {
                if (!file) return;
                try {
                  setBusy("uploading");
                  const result = await upload(`${uploadPathPrefix}${file.name}`, file, {
                    access: "private",
                    handleUploadUrl: "/api/recruiter/resume/upload",
                    clientPayload: JSON.stringify({ jobId: props.jobId }),
                  });
                  setBlob(result);
                  setBusy("idle");
                } catch {
                  setBusy("error");
                }
              }}
            >
              {blob ? "Uploaded" : busy === "uploading" ? "Uploading…" : "Upload to Sploink"}
            </button>
          </div>

          <div className="mt-5" ref={pagesRef} />
        </div>
      </section>

      <aside className="lg:col-span-4">
        <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
          <div className="text-xs font-semibold tracking-widest text-white/55">EVIDENCE</div>
          <div className="mt-3 space-y-3 text-sm text-white/70">
            <div>
              <div className="text-xs font-semibold tracking-widest text-white/55">Detected</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {detected.githubLogin ? (
                  <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80">
                    GitHub: {detected.githubLogin}
                  </span>
                ) : null}
                {detected.emails.map((e) => (
                  <span
                    key={e}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80"
                  >
                    {e}
                  </span>
                ))}
                {detected.skills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/70"
                  >
                    {s}
                  </span>
                ))}
                {!detected.githubLogin && !detected.emails.length && !detected.skills.length ? (
                  <div className="text-white/55">Upload a PDF to extract signals.</div>
                ) : null}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3">
              <div>
                <label className="text-xs font-semibold tracking-widest text-white/55">NAME (OPTIONAL)</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Jane Candidate"
                  className="mt-2 w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
                />
              </div>
              <div>
                <label className="text-xs font-semibold tracking-widest text-white/55">GITHUB (OPTIONAL)</label>
                <input
                  value={githubLogin}
                  onChange={(e) => setGithubLogin(e.target.value)}
                  placeholder="github.com/username"
                  className="mt-2 w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
                />
              </div>
              <div>
                <label className="text-xs font-semibold tracking-widest text-white/55">EMAIL (OPTIONAL)</label>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jane@email.com"
                  className="mt-2 w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
                />
              </div>
              <div>
                <label className="text-xs font-semibold tracking-widest text-white/55">NOTE (OPTIONAL)</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Anything you want to remember…"
                  className="mt-2 min-h-[88px] w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={!blob || busy === "adding"}
              className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
              onClick={async () => {
                if (!blob) return;
                try {
                  setBusy("adding");
                  const res = await fetch(`/api/company/jobs/${encodeURIComponent(props.jobId)}/applications`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                      githubLogin: githubLogin || undefined,
                      email: email || undefined,
                      displayName: displayName || undefined,
                      note: note || undefined,
                      resume: {
                        blobPathname: blob.pathname,
                        blobUrl: blob.url,
                        blobDownloadUrl: blob.downloadUrl,
                        originalFilename: file?.name ?? "resume.pdf",
                        contentType: file?.type ?? "application/pdf",
                        sizeBytes: file?.size ?? 0,
                        extractedText: { detected },
                      },
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json?.error ?? "Failed");
                  setBusy("idle");
                  alert("Added to job.");
                } catch {
                  setBusy("error");
                }
              }}
            >
              {busy === "adding" ? "Adding…" : "Add to this job"}
            </button>

            {busy === "error" ? (
              <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
                Something failed. Check Vercel logs for details.
              </div>
            ) : null}
          </div>
        </div>
      </aside>
    </div>
  );
}

