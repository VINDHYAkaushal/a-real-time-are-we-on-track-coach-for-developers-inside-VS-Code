"use client";

import { useEffect, useState } from "react";

export function TokenFetcher() {
  const [token, setToken] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [busy, setBusy] = useState<"idle" | "loading" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setBusy("loading");
    setError(null);
    setToken(null);
    setExpiresAt(null);

    (async () => {
      const res = await fetch("/api/ext/token", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as { token?: unknown; expiresAt?: unknown; error?: unknown } | null;
      if (!res.ok) {
        const msg = typeof json?.error === "string" ? json.error : `Failed to mint token (${res.status})`;
        throw new Error(msg);
      }
      const t = typeof json?.token === "string" ? json.token : null;
      if (!t) throw new Error("Missing token in response");
      if (cancelled) return;
      setToken(t);
      setExpiresAt(typeof json?.expiresAt === "string" ? json.expiresAt : null);
      setBusy("idle");
    })().catch((err) => {
      if (cancelled) return;
      setBusy("error");
      setError(err instanceof Error ? err.message : "Failed to mint token");
    });

    return () => {
      cancelled = true;
    };
  }, []);

  async function copy() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
    } catch {
      // ignore
    }
  }

  return (
    <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
      <div className="text-sm font-semibold">Extension Token</div>
      <div className="mt-1 text-xs text-white/55">
        Paste this into the extension’s “Connect” screen. It expires{expiresAt ? ` ${new Date(expiresAt).toLocaleString()}` : ""}.
      </div>

      {busy === "loading" ? (
        <div className="mt-4 text-sm text-white/70">Minting token…</div>
      ) : busy === "error" ? (
        <div className="mt-4 text-sm text-red-200/80">{error ?? "Failed to mint token."}</div>
      ) : token ? (
        <>
          <div className="mt-4 rounded-xl border border-white/10 bg-black/30 p-4">
            <div className="select-all break-all font-mono text-xs text-white/80">{token}</div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copy()}
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
            >
              Copy token
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
            >
              Refresh
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

