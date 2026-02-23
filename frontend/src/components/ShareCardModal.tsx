"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type Platform = "default" | "x" | "linkedin" | "instagram_square" | "instagram_story";

function getOrigin() {
  if (typeof window === "undefined") return "";
  return window.location.origin;
}

function profileUrl(origin: string, username: string, platform: Platform) {
  const base = `${origin}/${encodeURIComponent(username)}`;
  if (platform === "default") return base;
  return `${base}?platform=${encodeURIComponent(platform)}`;
}

function cardAssetUrl(origin: string, username: string, platform: Platform, download = false) {
  const base = `${origin}/api/card/${encodeURIComponent(username)}?platform=${encodeURIComponent(platform)}`;
  return download ? `${base}&download=1` : base;
}

async function copyToClipboard(text: string) {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function buttonClass() {
  return cn(
    "rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75",
    "hover:border-white/25 hover:bg-white/10 hover:text-white",
  );
}

export function ShareCardModal(props: { username: string; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const origin = getOrigin();
  const publicLink = profileUrl(origin, props.username, "default");

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 1200);
  }

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const xIntent = React.useMemo(() => {
    if (!publicLink) return "#";
    const u = encodeURIComponent(publicLink);
    const text = encodeURIComponent(`DevPulse card: @${props.username}`);
    return `https://x.com/intent/post?url=${u}&text=${text}`;
  }, [publicLink, props.username]);

  const linkedInIntent = React.useMemo(() => {
    if (!publicLink) return "#";
    const u = encodeURIComponent(publicLink);
    return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
  }, [publicLink]);

  async function onCopy(link: string) {
    const ok = await copyToClipboard(link);
    showToast(ok ? "Copied" : "Copy failed");
  }

  return (
    <>
      <button className={cn(buttonClass(), props.className)} onClick={() => setOpen(true)} type="button">
        Share
      </button>

      {open ? (
        <div className="fixed inset-0 z-[100]">
          <button
            type="button"
            className="absolute inset-0 bg-black/70"
            aria-label="Close share dialog"
            onClick={() => setOpen(false)}
          />

          <div className="absolute left-1/2 top-1/2 w-[min(92vw,720px)] -translate-x-1/2 -translate-y-1/2">
            <div className="rounded-2xl border border-white/12 bg-black/90 p-6 shadow-2xl shadow-black/50">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-semibold tracking-widest text-white/55">SHARE CARD</div>
                  <div className="mt-2 text-lg font-semibold tracking-tight">
                    @{props.username}
                  </div>
                  <div className="mt-1 text-sm text-white/55">
                    Public access: anyone with the link can view.
                  </div>
                </div>
                <button
                  type="button"
                  className={cn(buttonClass(), "px-3")}
                  onClick={() => setOpen(false)}
                >
                  Close
                </button>
              </div>

              <div className="mt-6 grid gap-4">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">LINK</div>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white/70">
                      <div className="truncate">{publicLink || `/${props.username}`}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button className={buttonClass()} type="button" onClick={() => onCopy(publicLink)}>
                        Copy link
                      </button>
                      <a className={buttonClass()} href={xIntent} target="_blank" rel="noreferrer">
                        Share to X
                      </a>
                      <a className={buttonClass()} href={linkedInIntent} target="_blank" rel="noreferrer">
                        Share to LinkedIn
                      </a>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">PLATFORM ASSETS</div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-white/10 bg-black/30 p-3">
                      <div className="text-xs font-semibold text-white/80">X / LinkedIn preview</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          className={buttonClass()}
                          type="button"
                          onClick={() => onCopy(profileUrl(origin, props.username, "x"))}
                        >
                          Copy X link
                        </button>
                        <button
                          className={buttonClass()}
                          type="button"
                          onClick={() => onCopy(profileUrl(origin, props.username, "linkedin"))}
                        >
                          Copy LinkedIn link
                        </button>
                        <button
                          className={buttonClass()}
                          type="button"
                          onClick={() => onCopy(cardAssetUrl(origin, props.username, "x"))}
                        >
                          Copy OG image URL
                        </button>
                      </div>
                      <div className="mt-2 text-xs text-white/45">
                        These links set the preview image to a platform-sized card.
                      </div>
                    </div>

                    <div className="rounded-lg border border-white/10 bg-black/30 p-3">
                      <div className="text-xs font-semibold text-white/80">Instagram</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <a
                          className={buttonClass()}
                          href={cardAssetUrl(origin, props.username, "instagram_square", true)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Download square
                        </a>
                        <a
                          className={buttonClass()}
                          href={cardAssetUrl(origin, props.username, "instagram_story", true)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Download story
                        </a>
                      </div>
                      <div className="mt-2 text-xs text-white/45">
                        Instagram typically requires uploading an image; we generate SVG assets sized for IG.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {toast ? (
                <div className="mt-4 text-xs font-semibold tracking-widest text-emerald-200/90">
                  {toast}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

