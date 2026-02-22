import { CandidateContext, defaultApiBaseUrl, ExtSummaryResponse, STORAGE_KEYS } from "./shared";

type Msg =
  | { type: "CANDIDATE_DETECTED"; login: string; atsUrl: string }
  | { type: "OPEN_PANEL" }
  | { type: "GET_STATE" }
  | { type: "SET_TOKEN"; token: string }
  | { type: "SET_API_BASE_URL"; apiBaseUrl: string };

type StateResponse = {
  ok: true;
  candidate: CandidateContext | null;
  summary: ExtSummaryResponse | null;
  apiBaseUrl: string;
  hasToken: boolean;
} | { ok: false; error: string; apiBaseUrl: string; hasToken: boolean };

const mem = {
  // tabId -> candidate
  candidateByTab: new Map<number, CandidateContext>(),
  // login -> latest summary
  summaryByLogin: new Map<string, ExtSummaryResponse>(),
};

async function getStored() {
  const v = await chrome.storage.local.get([STORAGE_KEYS.token, STORAGE_KEYS.apiBaseUrl]);
  const token = typeof v[STORAGE_KEYS.token] === "string" ? (v[STORAGE_KEYS.token] as string) : "";
  const apiBaseUrl =
    typeof v[STORAGE_KEYS.apiBaseUrl] === "string" ? (v[STORAGE_KEYS.apiBaseUrl] as string) : defaultApiBaseUrl();
  return { token, apiBaseUrl };
}

async function fetchSummary(params: { login: string; token: string; apiBaseUrl: string }): Promise<ExtSummaryResponse> {
  const url = new URL("/api/ext/summary", params.apiBaseUrl);
  url.searchParams.set("login", params.login);
  const res = await fetch(url.toString(), {
    method: "GET",
    headers: {
      authorization: `Bearer ${params.token}`,
    },
  });
  const json = (await res.json().catch(() => null)) as ExtSummaryResponse | { error?: unknown } | null;
  if (!res.ok) {
    const msg = typeof (json as { error?: unknown } | null)?.error === "string" ? (json as any).error : `Fetch failed (${res.status})`;
    throw new Error(msg);
  }
  if (!json || typeof (json as any).login !== "string") throw new Error("Bad summary response");
  return json as ExtSummaryResponse;
}

async function ensureSummary(tabId: number, login: string) {
  const cached = mem.summaryByLogin.get(login) ?? null;
  if (cached) return cached;
  const stored = await getStored();
  if (!stored.token) throw new Error("Not connected (missing token)");
  const summary = await fetchSummary({ login, token: stored.token, apiBaseUrl: stored.apiBaseUrl });
  mem.summaryByLogin.set(login, summary);
  return summary;
}

async function getActiveTabId(sender?: chrome.runtime.MessageSender): Promise<number | null> {
  const fromSender = sender?.tab?.id ?? null;
  if (typeof fromSender === "number") return fromSender;
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return typeof tabs[0]?.id === "number" ? tabs[0].id : null;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});

chrome.runtime.onMessage.addListener((message: Msg, sender, sendResponse) => {
  (async () => {
    const stored = await getStored();
    const apiBaseUrl = stored.apiBaseUrl;
    const hasToken = Boolean(stored.token);

    if (message?.type === "SET_TOKEN") {
      const token = (message.token ?? "").trim();
      await chrome.storage.local.set({ [STORAGE_KEYS.token]: token });
      mem.summaryByLogin.clear();
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === "SET_API_BASE_URL") {
      const apiBaseUrl = (message.apiBaseUrl ?? "").trim();
      await chrome.storage.local.set({ [STORAGE_KEYS.apiBaseUrl]: apiBaseUrl });
      mem.summaryByLogin.clear();
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === "CANDIDATE_DETECTED") {
      const tabId = await getActiveTabId(sender);
      if (tabId === null) {
        sendResponse({ ok: false, error: "No active tab" });
        return;
      }
      const ctx: CandidateContext = { login: message.login, atsUrl: message.atsUrl, detectedAt: Date.now() };
      mem.candidateByTab.set(tabId, ctx);
      try {
        const summary = hasToken ? await ensureSummary(tabId, message.login) : null;
        sendResponse({ ok: true, summary });
      } catch (err) {
        sendResponse({ ok: false, error: err instanceof Error ? err.message : "Failed", apiBaseUrl, hasToken });
      }
      return;
    }

    if (message?.type === "OPEN_PANEL") {
      const tabId = await getActiveTabId(sender);
      if (tabId !== null) {
        await chrome.sidePanel.open({ tabId }).catch(() => {});
      }
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === "GET_STATE") {
      const tabId = await getActiveTabId(sender);
      const candidate = tabId !== null ? mem.candidateByTab.get(tabId) ?? null : null;
      if (!hasToken) {
        const out: StateResponse = { ok: true, candidate, summary: null, apiBaseUrl, hasToken: false };
        sendResponse(out);
        return;
      }
      if (!candidate) {
        const out: StateResponse = { ok: true, candidate: null, summary: null, apiBaseUrl, hasToken: true };
        sendResponse(out);
        return;
      }
      try {
        const summary = await ensureSummary(tabId ?? 0, candidate.login);
        const out: StateResponse = { ok: true, candidate, summary, apiBaseUrl, hasToken: true };
        sendResponse(out);
      } catch (err) {
        const out: StateResponse = {
          ok: false,
          error: err instanceof Error ? err.message : "Failed to fetch summary",
          apiBaseUrl,
          hasToken: true,
        };
        sendResponse(out);
      }
      return;
    }

    sendResponse({ ok: false, error: "Unknown message", apiBaseUrl, hasToken } satisfies StateResponse);
  })();

  return true;
});

