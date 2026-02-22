"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PutBlobResult } from "@vercel/blob";
import { put } from "@vercel/blob/client";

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

async function putViaHandleUpload(params: {
  pathname: string;
  file: File;
  clientPayload: string;
}): Promise<PutBlobResult> {
  const res = await fetch("/api/recruiter/resume/upload", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: "blob.generate-client-token",
      payload: {
        pathname: params.pathname,
        clientPayload: params.clientPayload,
        multipart: false,
      },
    }),
  });
  const json = (await res.json().catch(() => null)) as { clientToken?: unknown; error?: unknown } | null;
  if (!res.ok) {
    const msg = typeof json?.error === "string" ? json.error : `Upload token failed (${res.status})`;
    throw new Error(msg);
  }
  const clientToken = typeof json?.clientToken === "string" ? json.clientToken : null;
  if (!clientToken) throw new Error("Upload token missing (clientToken)");

  return await put(params.pathname, params.file, {
    access: "private",
    token: clientToken,
    contentType: params.file.type || "application/pdf",
  });
}

function InlinePdfPreview(props: { url: string; open: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"idle" | "loading" | "error">("idle");

  useEffect(() => {
    if (!props.open) return;
    const root = rootRef.current;
    if (!root) return;

    let cancelled = false;
    setBusy("loading");
    root.innerHTML = "";

    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

      const resp = await fetch(props.url);
      if (!resp.ok) throw new Error(`Preview fetch failed (${resp.status})`);
      const buf = await resp.arrayBuffer();
      const doc = await pdfjs.getDocument({ data: buf }).promise;

      if (cancelled) return;

      const page = await doc.getPage(1);
      const viewport = page.getViewport({ scale: 1.15 });

      const wrap = document.createElement("div");
      wrap.className = "relative mx-auto w-full max-w-3xl overflow-hidden";

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.className = "block w-full";
      wrap.appendChild(canvas);

      root.appendChild(wrap);

      if (!ctx) throw new Error("Canvas unavailable");
      await page.render({ canvasContext: ctx, canvas, viewport }).promise;

      if (!cancelled) setBusy("idle");
    })().catch(() => {
      if (!cancelled) setBusy("error");
    });

    return () => {
      cancelled = true;
    };
  }, [props.open, props.url]);

  return (
    <div className="p-4">
      <div ref={rootRef} />
      {busy === "loading" ? (
        <div className="mt-3 text-sm text-white/55">Rendering preview…</div>
      ) : busy === "error" ? (
        <div className="mt-3 text-sm text-red-200/80">
          Preview failed. Use <span className="font-semibold">Open PDF →</span>.
        </div>
      ) : null}
    </div>
  );
}

function ResumeInboxCard(props: {
  item: InboxItem;
  accept: (id: string) => Promise<void>;
  reject: (id: string) => Promise<void>;
}) {
  const it = props.item;
  const d = (it.detected ?? null) as Detected | null;
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-white/12 bg-black/30 p-5">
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
                  <span key={e} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80">
                    {e}
                  </span>
                ))
              : null}
            {Array.isArray(d?.skills)
              ? d!.skills.slice(0, 8).map((s) => (
                  <span key={s} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/70">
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
            onClick={() => void props.accept(it.id)}
            className="inline-flex items-center justify-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
          >
            Add to cards
          </button>
          <button
            type="button"
            onClick={() => void props.reject(it.id)}
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
          >
            Reject
          </button>
        </div>
      </div>

      <details
        className="mt-4"
        onToggle={(e) => setPreviewOpen((e.currentTarget as HTMLDetailsElement).open)}
      >
        <summary className="cursor-pointer text-sm font-semibold text-white/80 hover:text-white">Preview</summary>
        <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-black/20">
          <InlinePdfPreview url={`/api/company/resume-inbox/${encodeURIComponent(it.id)}/blob`} open={previewOpen} />
        </div>
      </details>
    </div>
  );
}

export function ResumeInbox() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"idle" | "uploading" | "creating" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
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
                setErrorMsg(null);
                setBusy("uploading");
                const text = await extractTextFromPdf(file);
                const detected = detectFromText(text);

                const result: PutBlobResult = await putViaHandleUpload({
                  pathname: `${uploadPathPrefix}${file.name}`,
                  file,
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
              } catch (err) {
                const msg =
                  err instanceof Error
                    ? err.message
                    : typeof err === "string"
                      ? err
                      : "Upload failed. Check server logs.";
                setErrorMsg(msg);
                setBusy("error");
              }
            }}
          >
            {busy === "uploading" ? "Uploading…" : busy === "creating" ? "Saving…" : busy === "error" ? "Failed" : "Upload"}
          </button>
        </div>
      </div>

      {busy === "error" ? (
        <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          {errorMsg ?? "Upload failed."}
          {!errorMsg?.includes("BLOB_READ_WRITE_TOKEN") ? null : (
            <div className="mt-2 text-xs text-red-200/80">
              Fix: set <span className="font-mono">BLOB_READ_WRITE_TOKEN</span> in your <span className="font-mono">.env</span>{" "}
              (and Vercel env) then restart <span className="font-mono">npm run dev</span>.
            </div>
          )}
        </div>
      ) : null}

      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="text-sm text-white/60">Loading…</div>
        ) : items.length ? (
          items.map((it) => <ResumeInboxCard key={it.id} item={it} accept={accept} reject={reject} />)
        ) : (
          <div className="text-sm text-white/55">No resumes in inbox yet.</div>
        )}
      </div>
    </section>
  );
}

