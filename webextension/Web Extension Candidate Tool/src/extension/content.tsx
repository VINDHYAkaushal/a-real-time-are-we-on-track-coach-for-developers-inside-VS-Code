import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

import cssText from "../styles/index.css?inline";
import { defaultApiBaseUrl, ExtSummaryResponse, formatDaysAgo, parseGitHubLoginFromUrl, STORAGE_KEYS } from "./shared";

type Detected = {
  login: string;
  atsUrl: string;
};

declare const chrome: any;

function detectGitHubLogin(): Detected | null {
  const atsUrl = window.location.href;

  const dataLogin = document.querySelector<HTMLElement>("[data-github-username]")?.dataset?.githubUsername ?? null;
  if (dataLogin && typeof dataLogin === "string" && dataLogin.trim()) {
    return { login: dataLogin.trim(), atsUrl };
  }

  const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href*="github.com/"]'));
  for (const a of anchors) {
    const href = a.getAttribute("href") ?? "";
    const login = parseGitHubLoginFromUrl(href);
    if (login) return { login, atsUrl };
  }
  return null;
}

function OverlayApp() {
  const [detected, setDetected] = useState<Detected | null>(null);
  const [summary, setSummary] = useState<ExtSummaryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(defaultApiBaseUrl());

  useEffect(() => {
    chrome.storage?.local
      ?.get?.([STORAGE_KEYS.apiBaseUrl])
      ?.then((v: any) => {
        const u = typeof v?.[STORAGE_KEYS.apiBaseUrl] === "string" ? v[STORAGE_KEYS.apiBaseUrl] : null;
        if (u) setApiBaseUrl(u);
      })
      .catch?.(() => {});

    let stopped = false;
    const run = async () => {
      const d = detectGitHubLogin();
      if (!d) return;
      setDetected(d);
      setLoading(true);
      setError(null);
      try {
        const resp = await chrome.runtime.sendMessage({
          type: "CANDIDATE_DETECTED",
          login: d.login,
          atsUrl: d.atsUrl,
        });
        if (stopped) return;
        if (resp?.ok && resp?.summary) setSummary(resp.summary as ExtSummaryResponse);
        if (!resp?.ok && typeof resp?.error === "string") setError(resp.error);
      } catch (e) {
        if (!stopped) setError(e instanceof Error ? e.message : "Failed to talk to extension");
      } finally {
        if (!stopped) setLoading(false);
      }
    };

    run();
    const mo = new MutationObserver(() => run());
    mo.observe(document.documentElement, { childList: true, subtree: true });
    return () => {
      stopped = true;
      mo.disconnect();
    };
  }, []);

  const pill = useMemo(() => {
    const login = detected?.login ?? "candidate";
    const activity = summary?.summary.activity ?? null;
    const flags = summary?.summary.flags ?? [];
    const days = activity?.days_since_last_commit ?? null;
    const activeWeeks = activity?.active_weeks_26 ?? null;
    const activeWeeksText = typeof activeWeeks === "number" ? `${activeWeeks}/26w` : "—";
    const flagsText = flags.length ? `${flags.length} flag${flags.length === 1 ? "" : "s"}` : "No flags";
    const recencyText = days === null ? "Recency unknown" : days <= 7 ? `Active ${formatDaysAgo(days)}` : `Last active ${formatDaysAgo(days)}`;
    return { login, recencyText, activeWeeksText, flagsText };
  }, [detected?.login, summary]);

  if (!detected) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[2147483647]">
      <div className="w-[340px] overflow-hidden rounded-xl border border-white/10 bg-black text-white shadow-2xl">
        <div className="border-b border-white/10 bg-black px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="font-semibold">DevPulse</div>
            <div className="text-xs text-white/60">{pill.login}</div>
          </div>
          <div className="mt-2 text-xs text-white/60">
            {loading ? "Analyzing…" : error ? "Needs connection" : `${pill.recencyText} · ${pill.activeWeeksText} · ${pill.flagsText}`}
          </div>
        </div>

        {error ? (
          <div className="p-4 text-sm text-white/80">
            <div className="font-semibold">Connect to enable verification</div>
            <div className="mt-1 text-xs text-white/55">{error}</div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
                onClick={() => chrome.runtime.sendMessage({ type: "OPEN_PANEL" })}
              >
                Open panel
              </button>
              <button
                type="button"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:border-white/30 hover:bg-white/10"
                onClick={() => window.open(`${apiBaseUrl}/extension/connect`, "_blank")}
              >
                Get token
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                <div className="text-[11px] font-medium text-white/55">Recency</div>
                <div className="mt-0.5 text-xs font-semibold text-white">{summary ? pill.recencyText : "—"}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                <div className="text-[11px] font-medium text-white/55">Consistency</div>
                <div className="mt-0.5 text-xs font-semibold text-white">{pill.activeWeeksText}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
                <div className="text-[11px] font-medium text-white/55">Flags</div>
                <div className="mt-0.5 text-xs font-semibold text-white">{summary ? (summary.summary.flags.length ? summary.summary.flags.length : 0) : "—"}</div>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
                onClick={() => chrome.runtime.sendMessage({ type: "OPEN_PANEL" })}
              >
                View details
              </button>
              <button
                type="button"
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:border-white/30 hover:bg-white/10"
                onClick={() =>
                  window.open(
                    `${apiBaseUrl}/recruiter?tab=inbox&githubLogin=${encodeURIComponent(detected.login)}&source=extension`,
                    "_blank",
                  )
                }
              >
                Add to Sploink
              </button>
            </div>
          </div>
        )}

        <div className="border-t border-white/10 bg-black px-4 py-2 text-center text-[11px] text-white/45">
          Powered by DevPulse
        </div>
      </div>
    </div>
  );
}

function mount() {
  if ((window as any).__devpulseMounted) return;
  (window as any).__devpulseMounted = true;

  const host = document.createElement("div");
  host.id = "devpulse-ext-root";
  host.style.all = "initial";

  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = cssText;
  shadow.appendChild(style);

  const rootEl = document.createElement("div");
  shadow.appendChild(rootEl);

  document.documentElement.appendChild(host);
  createRoot(rootEl).render(
    <React.StrictMode>
      <OverlayApp />
    </React.StrictMode>,
  );
}

mount();

