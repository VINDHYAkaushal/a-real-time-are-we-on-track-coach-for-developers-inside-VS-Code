"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function GateClient(props: { nextPath?: string | null }) {
  const router = useRouter();
  const next = (props.nextPath && String(props.nextPath)) || "/";

  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as any;
        throw new Error(typeof json?.error === "string" ? json.error : `HTTP ${res.status}`);
      }
      router.replace(next);
      router.refresh();
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "Failed to unlock");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <label className="block font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
          Password
        </label>
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          autoFocus
          placeholder="••••••••••"
          className="mt-2 w-full rounded-xl border border-border/50 bg-background/40 px-4 py-2.5 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/50 focus:border-primary/40"
        />
      </div>

      {error ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 font-mono text-xs text-red-200">
          {error}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="submit"
          disabled={loading || !password}
          className="inline-flex items-center justify-center rounded-xl border border-primary/60 bg-primary/10 px-5 py-2.5 font-mono text-xs text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-60"
        >
          {loading ? "unlocking…" : "unlock"}
        </button>
        <div className="text-xs text-muted-foreground font-mono">
          next: <span className="text-foreground/80">{next}</span>
        </div>
      </div>
    </form>
  );
}

