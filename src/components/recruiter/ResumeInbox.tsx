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

type Verdict = "valid" | "invalid" | "unknown";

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
    if (!last || Math.abs(last.top - w.top) > threshold) lines.push({ top: w.top, words: [w] });
    else last.words.push(w);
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
  if (anchor && anchor.length >= 4) {
    const idx = lineNorm.indexOf(anchor);
    if (idx >= 0) {
      const ranges: Array<{ start: number; end: number; w: WordBox }> = [];
      let cursor = 0;
      for (const w of params.words) {
        const start = cursor;
        const end = cursor + (w.norm ? w.norm.length : 0);
        ranges.push({ start, end, w });
        cursor = end + 1;
      }
      const sel = ranges
        .filter((r) => r.end > idx && r.start < idx + anchor.length)
        .map((r) => r.w)
        .filter((w) => w.norm);
      if (sel.length) return sel;
    }
  }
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

async function extractTextFromPdfArrayBuffer(buf: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  // pdfjs may transfer/detach the passed buffer to its worker; always pass a copy.
  const doc = await pdfjs.getDocument({ data: buf.slice(0) }).promise;
  let all = "";
  for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    // @ts-expect-error pdfjs item typing
    all += tc.items.map((it) => (typeof it.str === "string" ? it.str : "")).join(" ") + "\n";
  }
  return all;
}

function HighlightedInboxPreview(props: { inboxId: string; open: boolean; githubLogin: string | null }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"idle" | "loading" | "error">("idle");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [claims, setClaims] = useState<ResumeClaim[]>([]);
  const [hoveredClaimId, setHoveredClaimId] = useState<string | null>(null);
  const [hoverPosition, setHoverPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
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
    if (!props.open) return;
    const root = rootRef.current;
    if (!root) return;

    let cancelled = false;
    setBusy("loading");
    setErrorText(null);
    setClaims([]);
    setHoveredClaimId(null);
    root.innerHTML = "";

    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

      const resp = await fetch(`/api/company/resume-inbox/${encodeURIComponent(props.inboxId)}/blob`);
      if (!resp.ok) throw new Error(`Preview fetch failed (${resp.status})`);
      const buf = await resp.arrayBuffer();

      const text = await extractTextFromPdfArrayBuffer(buf);
      const res = await fetch("/api/recruiter/resume/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, githubLogin: props.githubLogin || undefined }),
      });
      const json = (await res.json().catch(() => null)) as { claims?: unknown } | null;
      const analysisClaims = res.ok && Array.isArray(json?.claims) ? (json!.claims as ResumeClaim[]) : [];
      if (!cancelled) setClaims(analysisClaims);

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

      if (analysisClaims.length) {
        const textContent = (await page.getTextContent()) as unknown as {
          items?: Array<{ str?: unknown; transform?: unknown; width?: unknown; height?: unknown }>;
        };
        const items = Array.isArray(textContent.items) ? textContent.items : [];

        const Util = (pdfjs as unknown as { Util?: { transform: (a: number[], b: number[]) => number[] } }).Util;
        const vTransform = Array.isArray((viewport as unknown as { transform?: unknown }).transform)
          ? ((viewport as unknown as { transform: number[] }).transform as number[])
          : null;

        const words: WordBox[] = [];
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
          const widthPx = Number.isFinite(rawWidth) ? rawWidth * (viewport as any).scale : Math.max(8, fontHeight * 0.55 * Math.max(1, str.length));

          const rawHeight = typeof it.height === "number" ? it.height : NaN;
          const heightPx = Number.isFinite(rawHeight) ? rawHeight * (viewport as any).scale : fontHeight;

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
            const box: WordBox = { text: p, norm: normalizeForMatch(p), left, top, right, bottom: top + heightPx };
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
          const accent = isInvalid ? "rgba(245, 158, 11, 0.95)" : isUnknown ? "rgba(148, 163, 184, 0.85)" : "rgba(34, 197, 94, 0.75)";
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
            if (!last) merged.push({ ...r });
            else {
              const gap = r.left - last.right;
              const verticalOverlap = Math.min(last.bottom, r.bottom) - Math.max(last.top, r.top);
              const height = Math.max(last.bottom - last.top, r.bottom - r.top);
              const overlapsEnough = verticalOverlap >= Math.max(3, height * 0.35);
              if (gap <= gapPx && overlapsEnough) {
                last.right = Math.max(last.right, r.right);
                last.top = Math.min(last.top, r.top);
                last.bottom = Math.max(last.bottom, r.bottom);
              } else merged.push({ ...r });
            }
          }

          for (const seg of merged) {
            const left = Math.max(0, seg.left);
            const right = Math.max(left + 2, seg.right);
            const width = Math.max(2, right - left);
            const hitHeight = 14;
            const topH = Math.max(0, seg.bottom - hitHeight + 2);

            const hit = document.createElement("div");
            hit.setAttribute("aria-hidden", "true");
            hit.style.position = "absolute";
            hit.style.left = `${left}px`;
            hit.style.top = `${topH}px`;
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
            wrap.appendChild(hit);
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
            wrap.appendChild(icon);
          }
        }
      }

      if (!cancelled) setBusy("idle");
    })().catch((err) => {
      if (cancelled) return;
      const msg = err instanceof Error ? err.message : "Preview failed";
      setErrorText(msg);
      setBusy("error");
    });

    return () => {
      cancelled = true;
    };
  }, [props.githubLogin, props.inboxId, props.open]);

  const hoveredClaim = claims.find((c) => c.id === hoveredClaimId) ?? null;

  return (
    <div className="p-4">
      <div ref={rootRef} className="min-h-[240px]" />
      {busy === "loading" ? (
        <div className="mt-3 text-sm text-white/55">Rendering preview…</div>
      ) : busy === "error" ? (
        <div className="mt-3 text-sm text-red-200/80">
          Preview failed{errorText ? `: ${errorText}` : ""}. Use <span className="font-semibold">Open PDF →</span>.
        </div>
      ) : null}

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
              Add a GitHub username to verify this claim against repos, commits, and recency.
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
                  <div className="font-semibold text-gray-900">{hoveredClaim.status.evidence.lastActivityDays}d</div>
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
        </div>
      ) : null}
    </div>
  );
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
  const candidateLogin = it.githubLogin || d?.githubLogin || null;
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
            href={`/api/company/resume-inbox/${encodeURIComponent(it.id)}/blob`}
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
        <div
          className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-black/20"
          // Let the Chrome extension reliably detect the "active" candidate only when preview is open.
          data-github-username={previewOpen && candidateLogin ? candidateLogin : undefined}
        >
          <div className="border-b border-white/10 bg-black/40 px-4 py-3">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <div className="text-xs font-semibold tracking-widest text-white/55">CANDIDATE</div>
                <div className="mt-1 truncate text-sm font-semibold text-white/85">
                  {it.displayName || it.blob.originalFilename}
                </div>
                <div className="mt-1 flex flex-wrap gap-2 text-xs text-white/55">
                  {candidateLogin ? (
                    <a
                      href={`https://github.com/${encodeURIComponent(candidateLogin)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-white/70 hover:border-white/30 hover:bg-white/10 hover:text-white"
                    >
                      github.com/{candidateLogin}
                    </a>
                  ) : null}
                  {it.email ? (
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-white/70">
                      {it.email}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <a
                  href={`/api/company/resume-inbox/${encodeURIComponent(it.id)}/blob`}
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
          </div>

          <div className="grid grid-cols-1 gap-0 md:grid-cols-12">
            <div className="hidden border-r border-white/10 bg-black/30 p-4 md:col-span-3 md:block">
              <div className="text-xs font-semibold tracking-widest text-white/55">ATS NOTES</div>
              <div className="mt-3 text-sm text-white/60">
                This is a lightweight ATS-style frame so the Chrome extension can overlay during demo flows.
              </div>
              <div className="mt-4 space-y-2 text-xs text-white/55">
                <div>
                  <span className="font-semibold text-white/70">Stage</span>: Inbox
                </div>
                <div>
                  <span className="font-semibold text-white/70">Source</span>: Resume upload
                </div>
              </div>
            </div>
            <div className="md:col-span-9">
              <HighlightedInboxPreview inboxId={it.id} open={previewOpen} githubLogin={candidateLogin} />
            </div>
          </div>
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

