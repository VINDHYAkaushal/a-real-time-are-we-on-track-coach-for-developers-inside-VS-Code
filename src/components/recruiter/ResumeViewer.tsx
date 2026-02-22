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
  width?: unknown;
  height?: unknown;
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

type WordBox = {
  text: string;
  norm: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
};

function groupWordBoxesIntoLines(words: WordBox[]) {
  const threshold = 3; // px
  const sorted = words.slice().sort((a, b) => (a.top === b.top ? a.left - b.left : a.top - b.top));
  const lines: Array<{ top: number; words: WordBox[] }> = [];
  for (const w of sorted) {
    const last = lines.at(-1);
    if (!last || Math.abs(last.top - w.top) > threshold) {
      lines.push({ top: w.top, words: [w] });
    } else {
      last.words.push(w);
    }
  }
  for (const l of lines) l.words.sort((a, b) => a.left - b.left);
  return lines;
}

function wordsToLineText(words: WordBox[]) {
  return words
    .map((w) => w.text)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function selectWordsForClaim(params: { words: WordBox[]; claim: ResumeClaim }) {
  const lineNorm = params.words.map((w) => w.norm).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  const anchor = normalizeForMatch(params.claim.anchorText || "");

  // Prefer matching the anchorText as a contiguous substring (more "exact like Figma").
  if (anchor && anchor.length >= 4) {
    const idx = lineNorm.indexOf(anchor);
    if (idx >= 0) {
      const ranges: Array<{ start: number; end: number; w: WordBox }> = [];
      let cursor = 0;
      for (const w of params.words) {
        const start = cursor;
        const end = cursor + (w.norm ? w.norm.length : 0);
        ranges.push({ start, end, w });
        cursor = end + 1; // space
      }
      const sel = ranges
        .filter((r) => r.end > idx && r.start < idx + anchor.length)
        .map((r) => r.w)
        .filter((w) => w.norm);
      if (sel.length) return sel;
    }
  }

  // Fallback: token overlap (robust).
  const tokens = Array.from(
    new Set(
      [...(params.claim.keywords ?? []), params.claim.anchorText]
        .map((s) => normalizeForMatch(s || ""))
        .flatMap((s) => s.split(" "))
        .map((s) => s.trim())
        .filter((t) => t && (t.length >= 4 || /\d/.test(t))),
    ),
  );
  const picked = params.words.filter((w) => tokens.some((t) => w.norm.includes(t)));
  return picked.length ? picked : params.words;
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
  const hoverHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHoverHideTimer = () => {
    if (hoverHideTimer.current) {
      clearTimeout(hoverHideTimer.current);
      hoverHideTimer.current = null;
    }
  };

  const scheduleHidePopover = (delayMs = 150) => {
    clearHoverHideTimer();
    hoverHideTimer.current = setTimeout(() => setHoveredClaimId(null), delayMs);
  };

  useEffect(() => {
    return () => clearHoverHideTimer();
  }, []);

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
        meta.style.zIndex = "20";
        meta.textContent = `PAGE ${pageNum}`;
        pageWrap.appendChild(meta);

        root.appendChild(pageWrap);

        if (!context) continue;
        await page.render({ canvasContext: context, canvas, viewport }).promise;

        // Build a text layer on top of the canvas (used only as a geometry source fallback).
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

        // If we have claims, compute precise-ish geometry from textContent and draw overlays from that.
        if (analysisClaims.length) {
          let textContent: { items?: PdfTextItem[] } | null = null;
          try {
            textContent = (await page.getTextContent()) as unknown as { items?: PdfTextItem[] };
          } catch {
            textContent = null;
          }

          if (textContent?.items?.length) {
            const items = Array.isArray(textContent.items) ? textContent.items : [];
            const words: WordBox[] = [];

            const Util = (pdfjs as unknown as { Util?: { transform: (a: number[], b: number[]) => number[] } }).Util;
            const vTransform = Array.isArray((viewport as unknown as { transform?: unknown }).transform)
              ? ((viewport as unknown as { transform: number[] }).transform as number[])
              : null;

            for (const it of items) {
              const str = typeof it.str === "string" ? it.str : "";
              if (!str.trim()) continue;
              const t = Array.isArray(it.transform) ? (it.transform as number[]) : null;
              if (!t || !Util?.transform || !vTransform) continue;

              const tx = Util.transform(vTransform, t);
              const x = tx[4];
              const y = tx[5];
              const fontHeight = Math.max(6, Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || 10);
              const top = y - fontHeight;

              const rawWidth = typeof it.width === "number" ? it.width : NaN;
              const widthPx = Number.isFinite(rawWidth)
                ? rawWidth * (typeof (viewport as unknown as { scale?: unknown }).scale === "number" ? (viewport as any).scale : 1)
                : Math.max(8, fontHeight * 0.55 * Math.max(1, str.length));

              const rawHeight = typeof it.height === "number" ? it.height : NaN;
              const heightPx = Number.isFinite(rawHeight)
                ? rawHeight * (typeof (viewport as unknown as { scale?: unknown }).scale === "number" ? (viewport as any).scale : 1)
                : fontHeight;

              // Split into word-ish boxes so we can underline just a phrase.
              // If PDF.js already yields word items, this is near-perfect; otherwise it's a decent approximation.
              const parts = str.split(/(\s+)/).filter(Boolean);
              const totalChars = Math.max(1, str.length);
              const avgChar = Math.max(2, widthPx / totalChars);
              let cursorX = x;

              for (const p of parts) {
                const isSpace = /^\s+$/.test(p);
                const w = Math.max(1, avgChar * p.length);
                if (isSpace) {
                  cursorX += w;
                  continue;
                }

                const left = cursorX;
                const right = cursorX + w;
                const box: WordBox = {
                  text: p,
                  norm: normalizeForMatch(p),
                  left,
                  top,
                  right,
                  bottom: top + heightPx,
                };
                if (box.norm) words.push(box);
                cursorX += w;
              }
            }

            const lines = groupWordBoxesIntoLines(words);
            for (const line of lines) {
              const lineText = wordsToLineText(line.words);
              if (lineText.length < 18) continue;
              const match = analysisClaims.find((c) => claimMatchesLine(c, lineText));
              if (!match) continue;

              const isInvalid = match.status.verdict === "invalid";
              const isUnknown = match.status.verdict === "unknown";
              const isValid = match.status.verdict === "valid";
              const accent = isInvalid
                ? "rgba(245, 158, 11, 0.95)"
                : isUnknown
                  ? "rgba(148, 163, 184, 0.85)"
                  : "rgba(34, 197, 94, 0.75)";
              const iconKind: "warn" | "unknown" | "check" = isInvalid ? "warn" : isUnknown ? "unknown" : "check";

              const pickedWords = selectWordsForClaim({ words: line.words, claim: match });
              const rects = pickedWords
                .map((w) => ({ left: w.left, right: w.right, top: w.top, bottom: w.bottom }))
                .filter((r) => Number.isFinite(r.left) && Number.isFinite(r.right) && r.right - r.left >= 2)
                .sort((a, b) => a.left - b.left);

              const merged: Array<{ left: number; right: number; top: number; bottom: number }> = [];
              const gapPx = 10;
              for (const r of rects) {
                const last = merged.at(-1);
                if (!last) {
                  merged.push({ ...r });
                  continue;
                }
                const gap = r.left - last.right;
                const verticalOverlap = Math.min(last.bottom, r.bottom) - Math.max(last.top, r.top);
                const height = Math.max(last.bottom - last.top, r.bottom - r.top);
                const overlapsEnough = verticalOverlap >= Math.max(3, height * 0.35);
                if (gap <= gapPx && overlapsEnough) {
                  last.right = Math.max(last.right, r.right);
                  last.top = Math.min(last.top, r.top);
                  last.bottom = Math.max(last.bottom, r.bottom);
                } else {
                  merged.push({ ...r });
                }
              }

              // Create a thicker invisible hitbox so hover is easy (the prototype uses normal DOM hover).
              for (const seg of merged) {
                const left = Math.max(0, seg.left);
                const right = Math.max(left + 2, seg.right);
                const width = Math.max(2, right - left);
                const hitHeight = 14;
                const top = Math.max(0, seg.bottom - hitHeight + 2);

                const hit = document.createElement("div");
                hit.setAttribute("aria-hidden", "true");
                hit.style.position = "absolute";
                hit.style.left = `${left}px`;
                hit.style.top = `${top}px`;
                hit.style.width = `${width}px`;
                hit.style.height = `${hitHeight}px`;
                hit.style.borderBottom = `2px dotted ${accent}`;
                hit.style.zIndex = "9";
                hit.style.pointerEvents = "auto";
                hit.style.cursor = "pointer";
                hit.dataset.claimId = match.id;

                hit.onmouseenter = (event) => {
                  clearHoverHideTimer();
                  const id = (event.currentTarget as HTMLElement).dataset.claimId ?? null;
                  if (!id) return;
                  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
                  setHoverPosition({ x: rect.left, y: rect.bottom + 8 });
                  setHoveredClaimId(id);
                };
                hit.onmouseleave = () => scheduleHidePopover();

                pageWrap.appendChild(hit);
              }

              const lastSeg = merged.at(-1) ?? null;
              if (lastSeg && (isInvalid || isUnknown || isValid)) {
                const icon = document.createElement("div");
                icon.setAttribute("aria-hidden", "true");
                icon.style.position = "absolute";
                icon.style.left = `${Math.max(0, lastSeg.right + 4)}px`;
                const midY = (lastSeg.top + lastSeg.bottom) / 2;
                icon.style.top = `${Math.max(0, midY - (isInvalid ? 7 : 6))}px`;
                icon.style.color = accent;
                icon.style.opacity = isInvalid ? "0.95" : isUnknown ? "0.8" : "0.65";
                icon.style.zIndex = "10";
                icon.style.pointerEvents = "none";
                icon.innerHTML = svgIcon(iconKind);
                pageWrap.appendChild(icon);
              }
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

      {hoveredClaim ? (
        <div
          className={[
            "fixed z-50 w-[320px] rounded-lg bg-white p-5 shadow-2xl",
            hoveredClaim.status.verdict === "invalid"
              ? "border-2 border-amber-500"
              : hoveredClaim.status.verdict === "unknown"
                ? "border border-gray-200"
                : "border border-emerald-200",
          ].join(" ")}
          style={{ left: `${hoverPosition.x}px`, top: `${hoverPosition.y}px` }}
          onMouseEnter={() => clearHoverHideTimer()}
          onMouseLeave={() => scheduleHidePopover()}
        >
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={[
                "inline-flex items-center justify-center",
                hoveredClaim.status.verdict === "invalid"
                  ? "text-amber-600"
                  : hoveredClaim.status.verdict === "unknown"
                    ? "text-gray-500"
                    : "text-emerald-600",
              ].join(" ")}
              dangerouslySetInnerHTML={{
                __html: svgIcon(
                  hoveredClaim.status.verdict === "invalid"
                    ? "warn"
                    : hoveredClaim.status.verdict === "unknown"
                      ? "unknown"
                      : "check",
                ),
              }}
            />
            <div className="text-sm font-semibold text-gray-900">
              {hoveredClaim.status.verdict === "invalid"
                ? "Artifact Mismatch"
                : hoveredClaim.status.verdict === "unknown"
                  ? "Unverified"
                  : "Verified"}
            </div>
          </div>

          {hoveredClaim.status.verdict === "invalid" ? (
            <div className="mt-4 space-y-2">
              {hoveredClaim.status.issues.map((issue, idx) => (
                <div key={idx} className="flex items-start gap-2 text-sm">
                  <div className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-600" />
                  <div className="text-gray-700">{issue}</div>
                </div>
              ))}
            </div>
          ) : hoveredClaim.status.verdict === "unknown" ? (
            <div className="mt-3 text-sm text-gray-700">
              Add a GitHub username in the right panel to verify this claim against repos, commits, and recency.
            </div>
          ) : hoveredClaim.status.evidence ? (
            <div className="mt-4 space-y-2 text-sm text-gray-700">
              <div>
                Verified against <span className="font-semibold text-gray-900">{hoveredClaim.status.evidence.matchingRepos}</span>{" "}
                matching repos.
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 text-xs">
                <div>
                  <div className="text-gray-500">Commits</div>
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.totalCommits}</div>
                </div>
                <div>
                  <div className="text-gray-500">Merged PRs</div>
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.mergedPRs}</div>
                </div>
                <div>
                  <div className="text-gray-500">Active days</div>
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.activeDays}</div>
                </div>
                <div>
                  <div className="text-gray-500">Last activity</div>
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.lastActivityDays}d ago</div>
                </div>
                <div className="col-span-2">
                  <div className="text-gray-500">Primary tech</div>
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.primaryTech}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-3 text-sm text-gray-700">Verified.</div>
          )}

          {hoveredClaim.status.verdict === "invalid" && hoveredClaim.status.evidence ? (
            <div className="mt-4 border-t border-gray-200 pt-4">
              <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Artifact Summary
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div>
                  <div className="text-gray-500">Repos</div>
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.matchingRepos}</div>
                </div>
                <div>
                  <div className="text-gray-500">Commits</div>
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.totalCommits}</div>
                </div>
                <div>
                  <div className="text-gray-500">Last Activity</div>
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.lastActivityDays}d ago</div>
                </div>
                <div>
                  <div className="text-gray-500">Primary Tech</div>
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.primaryTech}</div>
                </div>
              </div>
            </div>
          ) : null}

          <button
            type="button"
            className="mt-4 w-full rounded bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
          >
            View Full Evidence
          </button>
        </div>
      ) : null}
    </div>
  );
}

