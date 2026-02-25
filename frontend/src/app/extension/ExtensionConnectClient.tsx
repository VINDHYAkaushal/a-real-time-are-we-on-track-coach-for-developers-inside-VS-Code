"use client";

import { useEffect, useMemo, useState } from "react";

export function ExtensionConnectClient(props: { login: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [lastUsedAt, setLastUsedAt] = useState<string | null>(null);
  const [hasTokenRow, setHasTokenRow] = useState<boolean>(false);

  const storageKey = useMemo(() => {
    const login = (props.login ?? "").trim().toLowerCase();
    return `devpulse.extensionToken.${login || "unknown"}`;
  }, [props.login]);

  const masked = useMemo(() => {
    if (!token) return null;
    if (token.length <= 10) return token;
    return `${token.slice(0, 6)}…${token.slice(-4)}`;
  }, [token]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { token?: unknown; expiresAt?: unknown };
      const cachedToken = typeof parsed?.token === "string" ? parsed.token : null;
      const cachedExpiresAt = typeof parsed?.expiresAt === "string" ? parsed.expiresAt : null;
      if (!cachedToken) return;
      if (cachedExpiresAt) {
        const ms = new Date(cachedExpiresAt).getTime();
        if (Number.isFinite(ms) && ms <= Date.now()) {
          localStorage.removeItem(storageKey);
          return;
        }
      }
      setToken(cachedToken);
      setExpiresAt(cachedExpiresAt);
    } catch {
      // ignore
    }
  }, [storageKey]);

  async function mint(rotate: boolean) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/telemetry/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "cursor-extension", rotate }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as { token?: unknown; expiresAt?: unknown };
      if (typeof json.token !== "string" || !json.token) throw new Error("Invalid token response");
      const exp = typeof json.expiresAt === "string" ? json.expiresAt : null;
      setToken(json.token);
      setExpiresAt(exp);
      try {
        localStorage.setItem(storageKey, JSON.stringify({ token: json.token, expiresAt: exp }));
      } catch {
        // ignore
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to mint token");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
    } catch {
      // ignore
    }
  }

  function forget() {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    setToken(null);
    setExpiresAt(null);
  }

  useEffect(() => {
    let cancelled = false;
    let t: any = null;

    async function poll() {
      try {
        const res = await fetch("/api/telemetry/recent?limit=1", {
          method: "GET",
          headers: { "Cache-Control": "no-cache" },
        });
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as any;
        const tok = json?.token ?? null;
        if (cancelled) return;
        if (tok) {
          setHasTokenRow(true);
          const lu = typeof tok.last_used_at === "string" ? tok.last_used_at : null;
          setLastUsedAt(lu);
        } else {
          setHasTokenRow(false);
          setLastUsedAt(null);
        }
      } catch {
        // ignore
      }
    }

    void poll();
    t = setInterval(poll, 5000);
    return () => {
      cancelled = true;
      if (t) clearInterval(t);
    };
  }, []);

  const connectedLabel = useMemo(() => {
    if (!hasTokenRow) return { tone: "muted" as const, text: "No token yet" };
    if (!lastUsedAt) return { tone: "warn" as const, text: "Waiting for extension…" };
    const ms = Date.now() - new Date(lastUsedAt).getTime();
    if (!Number.isFinite(ms)) return { tone: "warn" as const, text: "Waiting for extension…" };
    if (ms <= 90_000) return { tone: "ok" as const, text: "Connected" };
    return { tone: "warn" as const, text: "Disconnected (stale)" };
  }, [hasTokenRow, lastUsedAt]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => mint(false)}
          disabled={loading}
          className="inline-flex rounded-xl border border-border/50 bg-card/40 px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60"
        >
          {loading ? "generating…" : token ? "show token" : "generate token"}
        </button>
        <button
          onClick={() => mint(true)}
          disabled={loading}
          className="inline-flex rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2 font-mono text-xs text-red-200 transition-colors hover:border-red-500/40 hover:text-red-100 disabled:opacity-60"
        >
          rotate token
        </button>
        {token ? (
          <button
            onClick={forget}
            disabled={loading}
            className="inline-flex rounded-xl border border-border/50 bg-card/30 px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary disabled:opacity-60"
          >
            forget token
          </button>
        ) : null}
        <span
          className={[
            "inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px]",
            connectedLabel.tone === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : connectedLabel.tone === "warn"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                : "border-border/50 bg-card/30 text-muted-foreground",
          ].join(" ")}
          title={lastUsedAt ? `last seen: ${new Date(lastUsedAt).toLocaleString()}` : "No telemetry received yet"}
        >
          <span
            className={[
              "inline-block h-1.5 w-1.5 rounded-full",
              connectedLabel.tone === "ok" ? "bg-emerald-400" : connectedLabel.tone === "warn" ? "bg-amber-400" : "bg-muted-foreground/60",
            ].join(" ")}
          />
          {connectedLabel.text}
        </span>
        <a
          href="/api/telemetry/token"
          onClick={(e) => e.preventDefault()}
          className="text-xs text-muted-foreground"
        >
          token persists for 30 days (rotate explicitly)
        </a>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 font-mono text-xs text-red-200">
          {error}
        </div>
      ) : null}

      {token ? (
        <div className="rounded-xl border border-border/50 bg-background/40 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="font-mono text-xs text-muted-foreground">telemetry token</div>
            <button
              onClick={copy}
              className="rounded-lg border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              copy
            </button>
          </div>
          <div className="mt-3 select-all break-all rounded-lg border border-border/50 bg-card/30 p-3 font-mono text-xs text-foreground">
            {token}
          </div>
          <div className="mt-2 font-mono text-[10px] text-muted-foreground">
            masked: {masked}
          </div>
          {expiresAt ? (
            <div className="mt-1 font-mono text-[10px] text-muted-foreground">
              expires: {new Date(expiresAt).toLocaleString()}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl border border-border/50 bg-background/30 p-4 text-sm text-muted-foreground">
          Generate a token to connect your extension.
        </div>
      )}
    </div>
  );
}

