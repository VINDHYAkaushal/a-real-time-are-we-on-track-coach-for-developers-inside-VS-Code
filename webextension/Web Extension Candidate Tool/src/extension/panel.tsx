import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

import "../styles/index.css";
import { CandidateContext, defaultApiBaseUrl, ExtSummaryResponse, formatDaysAgo } from "./shared";

declare const chrome: any;

type State =
  | { kind: "loading" }
  | { kind: "disconnected"; apiBaseUrl: string; candidate: CandidateContext | null }
  | { kind: "ready"; apiBaseUrl: string; candidate: CandidateContext | null; summary: ExtSummaryResponse | null }
  | { kind: "error"; apiBaseUrl: string; error: string; candidate: CandidateContext | null };

function PanelApp() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [hasToken, setHasToken] = useState(false);
  const [tokenDraft, setTokenDraft] = useState("");
  const [apiBaseDraft, setApiBaseDraft] = useState(defaultApiBaseUrl());
  const [toast, setToast] = useState<string | null>(null);

  async function refresh() {
    setState({ kind: "loading" });
    const resp = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    const apiBaseUrl = typeof resp?.apiBaseUrl === "string" ? resp.apiBaseUrl : defaultApiBaseUrl();
    const candidate = (resp?.candidate ?? null) as CandidateContext | null;
    const connected = Boolean(resp?.hasToken);

    setApiBaseDraft(apiBaseUrl);
    setHasToken(connected);

    if (!connected) {
      setState({ kind: "disconnected", apiBaseUrl, candidate });
      return;
    }
    if (resp?.ok === false && typeof resp?.error === "string") {
      setState({ kind: "error", apiBaseUrl, error: resp.error, candidate });
      return;
    }
    const summary = (resp?.summary ?? null) as ExtSummaryResponse | null;
    setState({ kind: "ready", apiBaseUrl, candidate, summary });
  }

  useEffect(() => {
    refresh().catch(() => setState({ kind: "error", apiBaseUrl: defaultApiBaseUrl(), error: "Failed to load", candidate: null }));
    const t = setInterval(() => refresh().catch(() => {}), 4000);
    return () => clearInterval(t);
  }, []);

  async function saveToken() {
    const t = tokenDraft.trim();
    await chrome.runtime.sendMessage({ type: "SET_TOKEN", token: t });
    setTokenDraft("");
    await refresh();
    setToast(t ? "Connected." : "Disconnected.");
    window.setTimeout(() => setToast(null), 1800);
  }

  async function saveApiBaseUrl() {
    await chrome.runtime.sendMessage({ type: "SET_API_BASE_URL", apiBaseUrl: apiBaseDraft.trim() });
    await refresh();
  }

  const topLangs = useMemo(() => {
    const langs = (state.kind === "ready" ? state.summary?.summary.languageMix.top : []) ?? [];
    return langs.slice(0, 4);
  }, [state]);

  const headline = useMemo(() => {
    if (state.kind !== "ready" || !state.summary) return null;
    const a = state.summary.summary.activity;
    return {
      recency: formatDaysAgo(a.days_since_last_commit ?? null),
      consistency: `${a.active_weeks_26}/26 weeks`,
      trend: a.activity_trend.classification,
    };
  }, [state]);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="border-b border-white/10 bg-black px-5 py-4">
        <div className="text-sm font-semibold">DevPulse</div>
        <div className="mt-0.5 text-xs text-white/60">Candidate verification panel</div>
      </div>

      <div className="p-5 space-y-4">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="text-sm font-semibold">Connection</div>
                <span
                  className={[
                    "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                    hasToken ? "border-white/20 bg-white/10 text-white" : "border-white/10 bg-black/30 text-white/60",
                  ].join(" ")}
                >
                  {hasToken ? "Connected" : "Not connected"}
                </span>
              </div>
              <div className="mt-1 text-xs text-white/55">
                Mint a token at{" "}
                <a
                  className="font-semibold text-white underline"
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    chrome.tabs.create({ url: "http://localhost:3000/extension/connect" });
                  }}
                >
                  /extension/connect
                </a>{" "}
                and paste it here.
              </div>
            </div>
            <button
              type="button"
              onClick={() => refresh().catch(() => {})}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:border-white/30 hover:bg-white/10"
            >
              Refresh
            </button>
          </div>

          {toast ? (
            <div className="mt-3 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs font-semibold text-white/80">
              {toast}
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-1 gap-3">
            <div>
              <div className="text-xs font-semibold text-white/80">API Base URL</div>
              <div className="mt-1 flex gap-2">
                <input
                  value={apiBaseDraft}
                  onChange={(e) => setApiBaseDraft(e.target.value)}
                  placeholder="http://localhost:3000"
                  className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35"
                />
                <button
                  type="button"
                  onClick={() => void saveApiBaseUrl()}
                  className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
                >
                  Save
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-white/80">Extension Token</div>
              <div className="mt-1 flex gap-2">
                <input
                  value={tokenDraft}
                  onChange={(e) => setTokenDraft(e.target.value)}
                  placeholder="Paste token…"
                  className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35"
                />
                {hasToken ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTokenDraft("");
                      void saveToken();
                    }}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:border-white/30 hover:bg-white/10"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!tokenDraft.trim()}
                    onClick={() => void saveToken()}
                    className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
                  >
                    Connect
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <div className="text-sm font-semibold">Active candidate</div>
          <div className="mt-1 text-xs text-white/55">Open a candidate profile in your ATS (Lever/Greenhouse).</div>

          <div className="mt-3 rounded-lg border border-white/10 bg-black/30 p-3">
            <div className="text-xs text-white/55">GitHub</div>
            <div className="mt-1 text-sm font-semibold">
              {state.kind === "ready" && state.candidate ? state.candidate.login : state.kind === "disconnected" && state.candidate ? state.candidate.login : "—"}
            </div>
            <div className="mt-1 text-xs text-white/45 truncate">
              {state.kind === "ready" && state.candidate ? state.candidate.atsUrl : state.kind === "disconnected" && state.candidate ? state.candidate.atsUrl : ""}
            </div>
          </div>

          {state.kind === "ready" && state.candidate ? (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() =>
                  chrome.tabs.create({
                    url: `http://localhost:3000/recruiter?tab=inbox&githubLogin=${encodeURIComponent(state.candidate!.login)}&source=extension`,
                  })
                }
                className="flex-1 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
              >
                Add to Sploink
              </button>
              <button
                type="button"
                onClick={() => chrome.tabs.create({ url: `https://github.com/${encodeURIComponent(state.candidate!.login)}` })}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:border-white/30 hover:bg-white/10"
              >
                Open GitHub
              </button>
            </div>
          ) : null}
        </div>

        {state.kind === "loading" ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/70">Loading…</div>
        ) : state.kind === "disconnected" ? (
          <div className="rounded-xl border border-white/15 bg-white/[0.03] p-4 text-sm text-white/80">
            Not connected. Paste an extension token above.
          </div>
        ) : state.kind === "error" ? (
          <div className="rounded-xl border border-white/15 bg-white/[0.03] p-4 text-sm text-white/80">{state.error}</div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="text-sm font-semibold">Verification summary</div>

            {!state.summary ? (
              <div className="mt-2 text-sm text-white/70">No summary yet. Open a candidate page with a GitHub link.</div>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-white/10 bg-black/30 p-3">
                    <div className="text-[11px] font-medium text-white/55">Recency</div>
                    <div className="mt-1 text-sm font-semibold">{headline?.recency ?? "—"}</div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/30 p-3">
                    <div className="text-[11px] font-medium text-white/55">Consistency</div>
                    <div className="mt-1 text-sm font-semibold">{headline?.consistency ?? "—"}</div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/30 p-3">
                    <div className="text-[11px] font-medium text-white/55">Flags</div>
                    <div className="mt-1 text-sm font-semibold">{state.summary.summary.flags.length}</div>
                  </div>
                </div>

                {state.summary.summary.flags.length ? (
                  <div className="mt-3 rounded-lg border border-white/12 bg-black/30 p-3">
                    <div className="text-xs font-semibold text-white/80">Flags</div>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-white/70">
                      {state.summary.summary.flags.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="mt-3 rounded-lg border border-white/10 bg-black/30 p-3 text-xs font-semibold text-white/80">
                    No risk flags detected.
                  </div>
                )}

                <div className="mt-4">
                  <div className="text-xs font-semibold text-white/80">Language mix</div>
                  <div className="mt-2 space-y-2">
                    {topLangs.length ? (
                      topLangs.map((l) => (
                        <div key={l.name}>
                          <div className="flex items-center justify-between text-xs text-white/70">
                            <span>{l.name}</span>
                            <span className="font-semibold">{l.pct}%</span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full bg-white/70" style={{ width: `${Math.max(0, Math.min(100, l.pct))}%` }} />
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-white/55">No language signal.</div>
                    )}
                  </div>
                </div>

                <div className="mt-4 text-xs text-white/45">
                  Generated {new Date(state.summary.generatedAt).toLocaleString()}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PanelApp />
  </React.StrictMode>,
);

