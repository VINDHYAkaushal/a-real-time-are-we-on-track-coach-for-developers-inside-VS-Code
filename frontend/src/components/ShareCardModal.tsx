"use client";

import * as React from "react";
import { createPortal } from "react-dom";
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

function buttonClass(variant: "default" | "primary" = "default") {
  if (variant === "primary") {
    return cn(
      "rounded border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 font-mono text-xs font-semibold text-emerald-400",
      "hover:border-emerald-400/60 hover:bg-emerald-400/20 transition-colors",
    );
  }
  return cn(
    "rounded border border-white/10 bg-white/5 px-4 py-2 font-mono text-xs text-white/70",
    "hover:border-white/20 hover:bg-white/10 hover:text-white transition-colors",
  );
}

export function ShareCardModal(props: { username: string; buildScore?: number; archetype?: string; className?: string }) {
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

  const tweetText = React.useMemo(() => {
    const score = props.buildScore;
    const arch = props.archetype;
    if (score && arch) {
      return `My DevPulse BuildScore: ${score}/1000 — "${arch}"\n\nAI analyzed my GitHub and generated a developer identity card. What's yours?`;
    }
    if (score) {
      return `My DevPulse BuildScore: ${score}/1000\n\nAI analyzed my actual GitHub commits and built a developer identity card. What's yours?`;
    }
    return `Just got my DevPulse developer identity card — AI-analyzed from my actual GitHub activity. What's yours?`;
  }, [props.buildScore, props.archetype]);

  const xIntent = React.useMemo(() => {
    if (!publicLink) return "#";
    const u = encodeURIComponent(publicLink);
    const text = encodeURIComponent(tweetText);
    return `https://x.com/intent/post?url=${u}&text=${text}`;
  }, [publicLink, tweetText]);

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
      <button className={cn(buttonClass("primary"), props.className)} onClick={() => setOpen(true)} type="button">
        share
      </button>

      {open ? createPortal(
        <div className="fixed inset-0 z-[100] overflow-y-auto">
          <button
            type="button"
            className="fixed inset-0 bg-black/70"
            aria-label="Close share dialog"
            onClick={() => setOpen(false)}
          />

          <div className="relative mx-auto my-12 w-[min(92vw,640px)]">
            <div className="rounded-xl border border-white/10 bg-[#0a0c10]/95 p-6 shadow-2xl shadow-black/60 backdrop-blur-xl font-mono">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-white/40">Share Profile</div>
                  <div className="mt-2 text-lg font-bold tracking-tight">
                    @{props.username}
                  </div>
                  <div className="mt-1 text-xs text-white/40">
                    Public — anyone with the link can view
                  </div>
                </div>
                <button
                  type="button"
                  className={cn(buttonClass(), "px-3")}
                  onClick={() => setOpen(false)}
                >
                  esc
                </button>
              </div>

              {/* Tweet preview */}
              <div className="mt-6 rounded-lg border border-white/8 bg-white/[0.02] p-4">
                <div className="text-[10px] uppercase tracking-[0.2em] text-white/35">Pre-filled tweet</div>
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-white/60">{tweetText}</p>
              </div>

              {/* Share actions */}
              <div className="mt-4 grid gap-3">
                <div className="rounded-lg border border-white/8 bg-white/[0.02] p-4">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-white/35">Link</div>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1 rounded border border-white/8 bg-black/40 px-3 py-2 text-xs text-white/50">
                      <div className="truncate">{publicLink || `/${props.username}`}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button className={buttonClass("primary")} type="button" onClick={() => onCopy(publicLink)}>
                        copy link
                      </button>
                      <a className={buttonClass()} href={xIntent} target="_blank" rel="noreferrer">
                        post to X
                      </a>
                      <a className={buttonClass()} href={linkedInIntent} target="_blank" rel="noreferrer">
                        share on LinkedIn
                      </a>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-white/8 bg-white/[0.02] p-4">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-white/35">Embed & Download</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      className={buttonClass()}
                      type="button"
                      onClick={() => onCopy(cardAssetUrl(origin, props.username, "x"))}
                    >
                      copy OG image URL
                    </button>
                    <a
                      className={buttonClass()}
                      href={cardAssetUrl(origin, props.username, "instagram_square", true)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      download square
                    </a>
                    <a
                      className={buttonClass()}
                      href={cardAssetUrl(origin, props.username, "instagram_story", true)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      download story
                    </a>
                  </div>
                  <div className="mt-2 text-[10px] text-white/30">
                    OG image is auto-generated — Twitter/LinkedIn will show your card preview when sharing.
                  </div>
                </div>
              </div>

              {toast ? (
                <div className="mt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-400">
                  {toast}
                </div>
              ) : null}
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}

