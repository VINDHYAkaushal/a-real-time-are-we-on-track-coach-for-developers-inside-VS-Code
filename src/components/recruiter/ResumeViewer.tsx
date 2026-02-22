"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PutBlobResult } from "@vercel/blob";
import { put } from "@vercel/blob/client";

type Verdict = "valid" | "invalid" | "unknown";

type Detected = {
  githubLogin?: string;
  emails: string[];
  skills: string[];
};

type ClaimEvidence = {
  matchingRepos: number;
  mergedPRs: number;
  activeDays: number;
  lastActivityDays: number;
  totalCommits: number;
  hasOwnership: boolean;
  primaryTech: string;
};

type ResumeClaim = {
  id: string;
  anchorText: string;
  keywords: string[];
  status: {
    verdict: Verdict;
    issues: string[];
    evidence: ClaimEvidence | null;
  };
};

type PdfTextItem = {
  str?: unknown;
  transform?: unknown;
  hasEOL?: unknown;
};

function textContentToLines(tc: { items?: PdfTextItem[] }): string[] {
  const items = Array.isArray(tc.items) ? tc.items : [];

  const rows = items
    .map((it) => {
      const str = typeof it.str === "string" ? it.str : "";
      const t = Array.isArray(it.transform) ? (it.transform as number[]) : null;
      const x = t && typeof t[4] === "number" ? t[4] : 0;
      const y = t && typeof t[5] === "number" ? t[5] : 0;
      const eol = Boolean(it.hasEOL);
      return { str, x, y, eol };
    })
    .filter((r) => r.str.trim().length > 0);

  // Sort top-to-bottom, left-to-right.
  rows.sort((a, b) => (b.y === a.y ? a.x - b.x : b.y - a.y));

  const lineThreshold = 2.5;
  const lines: { y: number; parts: { str: string; x: number; eol: boolean }[] }[] = [];

  for (const r of rows) {
    const last = lines.at(-1);
    if (!last || Math.abs(last.y - r.y) > lineThreshold) {
      lines.push({ y: r.y, parts: [{ str: r.str, x: r.x, eol: r.eol }] });
    } else {
      last.parts.push({ str: r.str, x: r.x, eol: r.eol });
      last.y = (last.y + r.y) / 2;
    }
    if (r.eol) {
      // Force new line group.
      lines.push({ y: r.y - 10_000, parts: [] });
    }
  }

  const out: string[] = [];
  for (const line of lines) {
    if (!line.parts.length) continue;
    line.parts.sort((a, b) => a.x - b.x);
    const joined = line.parts
      .map((p) => p.str)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (joined) out.push(joined);
  }
  return out;
}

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

function normalizeForMatch(s: string) {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\w+.%/#-]+/g, " ")
    .trim();
}

function claimMatchesLine(claim: ResumeClaim, lineText: string) {
  const line = normalizeForMatch(lineText);
  const keys = (claim.keywords ?? []).map((k) => normalizeForMatch(k)).filter(Boolean);
  if (!keys.length) return false;
  const hit = keys.filter((k) => line.includes(k)).length;
  return hit >= Math.min(4, Math.max(2, Math.ceil(keys.length * 0.5)));
}

function svgIcon(kind: "check" | "warn" | "unknown") {
  if (kind === "check") {
    return `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 6L9 17l-5-5" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  if (kind === "unknown") {
    return `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10Z" stroke="currentColor" stroke-width="2"/><path d="M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-.9.7-1.7 1.2-1.7 2.7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 17h.01" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10.3 3.4c.7-1.2 2.4-1.2 3.1 0l8.1 14c.7 1.2-.2 2.6-1.6 2.6H3.8c-1.4 0-2.3-1.4-1.6-2.6l8.1-14Z" stroke="currentColor" stroke-width="2"/><path d="M12 9v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 17h.01" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;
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

export function ResumeViewer(props: { jobId: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [blob, setBlob] = useState<PutBlobResult | null>(null);
  const [scale, setScale] = useState(1.25);
  const [busy, setBusy] = useState<"idle" | "uploading" | "rendering" | "adding" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detected, setDetected] = useState<Detected>({ emails: [], skills: [] });
  const [claims, setClaims] = useState<ResumeClaim[]>([]);
  const [hoveredClaimId, setHoveredClaimId] = useState<string | null>(null);
  const [hoverPosition, setHoverPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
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
      const allLines: string[] = [];
      for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        const lines = textContentToLines(tc as unknown as { items?: PdfTextItem[] });
        allLines.push(...lines, "");
      }
      const all = allLines.join("\n");
      const d = detectFromText(all);
      setDetected(d);
      if (!githubLogin && d.githubLogin) setGithubLogin(d.githubLogin);
      if (!email && d.emails[0]) setEmail(d.emails[0]);

      let analysisClaims: ResumeClaim[] = [];
      try {
        const gh = (d.githubLogin || githubLogin || "").trim();
        const res = await fetch("/api/recruiter/resume/analyze", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            text: all,
            githubLogin: gh ? gh : undefined,
          }),
        });
        const json = (await res.json().catch(() => null)) as { claims?: unknown } | null;
        if (res.ok && Array.isArray(json?.claims)) {
          analysisClaims = json!.claims as ResumeClaim[];
        }
      } catch {
        analysisClaims = [];
      }
      setClaims(analysisClaims);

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

        const textLayer = document.createElement("div");
        textLayer.className = "absolute inset-0";
        // Keep the actual PDF canvas visible; use this layer only for underline + hover targets.
        textLayer.style.color = "transparent";
        textLayer.style.pointerEvents = "none";
        textLayer.style.mixBlendMode = "normal";
        pageWrap.appendChild(textLayer);

        const meta = document.createElement("div");
        meta.className =
          "absolute left-3 top-3 rounded-full border border-white/15 bg-black/40 px-2 py-1 text-[10px] font-semibold tracking-widest text-white/75";
        meta.textContent = `PAGE ${pageNum}`;
        pageWrap.appendChild(meta);

        root.appendChild(pageWrap);

        if (!context) continue;
        await page.render({ canvasContext: context, canvas, viewport }).promise;

        // Build an interactive text layer on top of the canvas (Option B).
        try {
          const textContent = await page.getTextContent();
          const TextLayer = (pdfjs as unknown as { TextLayer?: unknown }).TextLayer as
            | (new (args: { textContentSource: unknown; container: HTMLElement; viewport: unknown }) => {
                render: () => Promise<unknown>;
              })
            | undefined;

          if (!TextLayer) {
            textLayer.remove();
          } else {
            const layer = new TextLayer({ textContentSource: textContent, container: textLayer, viewport });
            await layer.render();
          }
        } catch {
          textLayer.remove();
        }

        // If we have a text layer, annotate claim-like lines with subtle checks / warnings.
        if (textLayer.isConnected && analysisClaims.length) {
          // Group spans by line (Y position), then match claims by keyword overlap.
          const spans = Array.from(textLayer.querySelectorAll("span")).filter(
            (el) => (el as HTMLElement).innerText && (el as HTMLElement).offsetParent,
          ) as HTMLElement[];

          const pageRect = pageWrap.getBoundingClientRect();
          type SpanWithPos = { el: HTMLElement; top: number; left: number };
          const positioned: SpanWithPos[] = spans.map((el) => {
            const r = el.getBoundingClientRect();
            return { el, top: Math.round(r.top - pageRect.top), left: Math.round(r.left - pageRect.left) };
          });
          positioned.sort((a, b) => (a.top === b.top ? a.left - b.left : a.top - b.top));

          const lines: { top: number; spans: HTMLElement[] }[] = [];
          const threshold = 3; // px
          for (const s of positioned) {
            const last = lines.at(-1);
            if (!last || Math.abs(last.top - s.top) > threshold) {
              lines.push({ top: s.top, spans: [s.el] });
            } else {
              last.spans.push(s.el);
            }
          }

          for (const line of lines) {
            const lineText = line.spans.map((s) => s.innerText).join(" ").replace(/\s+/g, " ").trim();
            if (lineText.length < 18) continue;

            const match = analysisClaims.find((c) => claimMatchesLine(c, lineText));
            if (!match) continue;

            const isInvalid = match.status.verdict === "invalid";
            const isUnknown = match.status.verdict === "unknown";
            const accent = isInvalid
              ? "rgba(245, 158, 11, 0.95)"
              : isUnknown
                ? "rgba(148, 163, 184, 0.7)"
                : "rgba(34, 197, 94, 0.55)";

            // Render a single continuous underline overlay for the line.
            // Styling PDF.js spans can be hard to notice due to transforms/fragmentation.
            if (isInvalid || isUnknown) {
              const rects = line.spans.map((s) => s.getBoundingClientRect());
              const left = Math.min(...rects.map((r) => r.left)) - pageRect.left;
              const right = Math.max(...rects.map((r) => r.right)) - pageRect.left;
              const bottom = Math.max(...rects.map((r) => r.bottom)) - pageRect.top;
              const width = Math.max(1, right - left);

              const underline = document.createElement("div");
              underline.setAttribute("aria-hidden", "true");
              underline.style.position = "absolute";
              underline.style.left = `${Math.max(0, left)}px`;
              underline.style.top = `${Math.max(0, bottom - 2)}px`;
              underline.style.width = `${width}px`;
              underline.style.height = "0px";
              underline.style.borderBottom = isInvalid
                ? "2px dotted rgba(245, 158, 11, 0.95)"
                : "2px dotted rgba(148, 163, 184, 0.95)";
              underline.style.boxShadow = isInvalid
                ? "0 1px 0 rgba(245, 158, 11, 0.22)"
                : "0 1px 0 rgba(148, 163, 184, 0.18)";
              underline.style.zIndex = "10";
              underline.style.pointerEvents = "auto";
              underline.style.cursor = "pointer";
              underline.dataset.claimId = match.id;

              underline.onmouseenter = (event) => {
                const id = (event.currentTarget as HTMLElement).dataset.claimId ?? null;
                if (!id) return;
                const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
                setHoverPosition({ x: rect.left, y: rect.bottom + 8 });
                setHoveredClaimId(id);
              };
              underline.onmouseleave = () => setHoveredClaimId(null);

              pageWrap.appendChild(underline);
            }

            const lastSpan = line.spans.at(-1);
            if (lastSpan) {
              const icon = document.createElement("span");
              icon.setAttribute("aria-hidden", "true");
              icon.style.display = "inline-flex";
              icon.style.alignItems = "center";
              icon.style.marginLeft = "4px";
              icon.style.color = accent;
              icon.style.opacity = isInvalid ? "0.95" : isUnknown ? "0.75" : "0.35";
              icon.innerHTML = svgIcon(isInvalid ? "warn" : isUnknown ? "unknown" : "check");
              lastSpan.appendChild(icon);
            }
          }
        }
      }

      setBusy("idle");
    }

    run().catch((err) => {
      const msg =
        err instanceof Error ? err.message : typeof err === "string" ? err : "Resume processing failed.";
      setErrorMsg(msg);
      setBusy("error");
    });
  }, [file, scale, props.jobId, githubLogin, email]);

  const hoveredClaim = claims.find((c) => c.id === hoveredClaimId) ?? null;

  return (
    <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-12">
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
                  setErrorMsg(null);
                  setBusy("uploading");
                  const result = await putViaHandleUpload({
                    pathname: `${uploadPathPrefix}${file.name}`,
                    file,
                    clientPayload: JSON.stringify({ jobId: props.jobId }),
                  });
                  setBlob(result);
                  setBusy("idle");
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

            <div className="mt-4">
              <div className="text-xs font-semibold tracking-widest text-white/55">Claims</div>
              <div className="mt-2 text-xs text-white/55">
                {claims.length ? (
                  <>
                    {claims.filter((c) => c.status.verdict === "valid").length} verified ·{" "}
                    {claims.filter((c) => c.status.verdict === "invalid").length} flagged ·{" "}
                    {claims.filter((c) => c.status.verdict === "unknown").length} unverified
                  </>
                ) : (
                  "Upload a PDF to auto-audit claim-like bullets."
                )}
              </div>
              {claims.some((c) => c.status.verdict === "invalid") ? (
                <div className="mt-2 text-xs text-white/50">
                  Tip: hover the amber underline on the resume to see evidence.
                </div>
              ) : null}
              {!claims.length || claims.every((c) => c.status.verdict === "unknown") ? (
                <div className="mt-2 text-xs text-white/45">
                  Add a GitHub username above to verify claims against real artifacts.
                </div>
              ) : null}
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
                  setErrorMsg(null);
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
                } catch (err) {
                  const msg =
                    err instanceof Error
                      ? err.message
                      : typeof err === "string"
                        ? err
                        : "Add to job failed. Check server logs.";
                  setErrorMsg(msg);
                  setBusy("error");
                }
              }}
            >
              {busy === "adding" ? "Adding…" : "Add to this job"}
            </button>

            {busy === "error" ? (
              <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
                {errorMsg ?? "Something failed. Check server logs for details."}
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      {hoveredClaim && hoveredClaim.status.verdict !== "valid" ? (
        <div
          className={[
            "fixed z-50 w-[320px] rounded-2xl bg-black/90 p-4 shadow-2xl backdrop-blur",
            hoveredClaim.status.verdict === "invalid" ? "border border-amber-500/70" : "border border-white/15",
          ].join(" ")}
          style={{ left: `${hoverPosition.x}px`, top: `${hoverPosition.y}px` }}
        >
          <div className="flex items-center gap-2">
            <div
              className={[
                "inline-flex size-7 items-center justify-center rounded-full border text-amber-200",
                hoveredClaim.status.verdict === "invalid"
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                  : "border-white/15 bg-white/5 text-white/80",
              ].join(" ")}
            >
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-center"
                // Inline SVG to avoid React icon deps here.
                dangerouslySetInnerHTML={{
                  __html: svgIcon(hoveredClaim.status.verdict === "invalid" ? "warn" : "unknown"),
                }}
              />
            </div>
            <div className="text-sm font-semibold text-white">
              {hoveredClaim.status.verdict === "invalid" ? "Low evidence" : "Unverified"}
            </div>
          </div>

          {hoveredClaim.status.verdict === "invalid" ? (
            <div className="mt-3 space-y-2 text-sm text-white/80">
              {hoveredClaim.status.issues.map((issue, idx) => (
                <div key={idx} className="flex gap-2">
                  <div className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-400" />
                  <div>{issue}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-3 text-sm text-white/75">
              Add a GitHub username in the right panel to verify claims against real repos, commits, and recency.
            </div>
          )}

          {hoveredClaim.status.verdict === "invalid" && hoveredClaim.status.evidence ? (
            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="text-[10px] font-semibold tracking-widest text-white/55">ARTIFACT SUMMARY</div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs text-white/80">
                <div>
                  <div className="text-white/50">Repos</div>
                  <div className="font-semibold text-white">{hoveredClaim.status.evidence.matchingRepos}</div>
                </div>
                <div>
                  <div className="text-white/50">Commits</div>
                  <div className="font-semibold text-white">{hoveredClaim.status.evidence.totalCommits}</div>
                </div>
                <div>
                  <div className="text-white/50">Last Activity</div>
                  <div className="font-semibold text-white">{hoveredClaim.status.evidence.lastActivityDays}d ago</div>
                </div>
                <div>
                  <div className="text-white/50">Primary Tech</div>
                  <div className="font-semibold text-white">{hoveredClaim.status.evidence.primaryTech}</div>
                </div>
              </div>
            </div>
          ) : null}

          <div className="mt-3 text-xs text-white/45">
            Claim: <span className="text-white/65">{hoveredClaim.anchorText}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

