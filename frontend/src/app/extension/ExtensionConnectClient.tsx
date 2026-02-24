"use client";

import { useMemo, useState } from "react";

export function ExtensionConnectClient() {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const masked = useMemo(() => {
    if (!token) return null;
    if (token.length <= 10) return token;
    return `${token.slice(0, 6)}…${token.slice(-4)}`;
  }, [token]);

  async function mint() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/telemetry/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: "cursor-extension" }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as { token?: unknown };
      if (typeof json.token !== "string" || !json.token) throw new Error("Invalid token response");
      setToken(json.token);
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

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={mint}
          disabled={loading}
          className="inline-flex rounded-xl border border-border/50 bg-card/40 px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60"
        >
          {loading ? "generating…" : token ? "rotate token" : "generate token"}
        </button>
        <a
          href="/api/telemetry/token"
          onClick={(e) => e.preventDefault()}
          className="text-xs text-muted-foreground"
        >
          token is shown once per rotation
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
        </div>
      ) : (
        <div className="rounded-xl border border-border/50 bg-background/30 p-4 text-sm text-muted-foreground">
          Generate a token to connect your extension.
        </div>
      )}
    </div>
  );
}

