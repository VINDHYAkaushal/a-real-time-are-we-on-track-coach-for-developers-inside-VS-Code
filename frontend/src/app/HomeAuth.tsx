"use client";

import * as React from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import { cn } from "@/lib/utils";

export function HomeAuth() {
  const { data: session, status } = useSession();
  const login = session?.githubLogin ?? null;

  const [email, setEmail] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [phase, setPhase] = React.useState<"idle" | "checking" | "generating">("idle");
  const abortRef = React.useRef<AbortController | null>(null);

  const shouldAutoGenerate = React.useMemo(() => {
    if (typeof window === "undefined") return false;
    const u = new URL(window.location.href);
    return u.searchParams.get("autogen") === "1";
  }, []);

  function clearAutogenParam() {
    const u = new URL(window.location.href);
    if (!u.searchParams.has("autogen")) return;
    u.searchParams.delete("autogen");
    window.history.replaceState({}, "", u.pathname + (u.searchParams.toString() ? `?${u.searchParams.toString()}` : "") + u.hash);
  }

  async function onSwitchAccount() {
    setBusy(true);
    setError(null);
    try {
      await signOut({ redirect: false });
      window.location.assign("https://github.com/logout");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start account switch. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function onGenerate() {
    setBusy(true);
    setError(null);
    setPhase("generating");
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/snapshot/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim() || null }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `HTTP ${res.status}`);
      }
      const json = (await res.json()) as { profileUrl?: string };
      if (json.profileUrl) window.location.assign(json.profileUrl);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setError("Cancelled.");
      } else {
        setError(e instanceof Error ? e.message : "Couldn't generate your card. Try again.");
      }
    } finally {
      setBusy(false);
      setPhase("idle");
    }
  }

  React.useEffect(() => {
    if (status !== "authenticated" || !login) return;
    if (!shouldAutoGenerate) return;

    let cancelled = false;

    async function run() {
      setPhase("checking");
      setError(null);
      try {
        const res = await fetch("/api/snapshot/status", { method: "GET" });
        if (!res.ok) throw new Error(await res.text());
        const json = (await res.json()) as { hasSnapshot?: boolean; profileUrl?: string };
        if (cancelled) return;

        clearAutogenParam();
        if (json.hasSnapshot && json.profileUrl) {
          window.location.assign(json.profileUrl);
          return;
        }
        await onGenerate();
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Couldn't load your status.");
      } finally {
        if (!cancelled) setPhase("idle");
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, login]);

  if (status === "loading") {
    return (
      <div className="rounded-xl border border-border bg-card/60 glass p-4 font-mono text-sm text-muted-foreground">
        Checking session…
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => signIn("github", { callbackUrl: "/?autogen=1" })}
          className="group relative inline-flex items-center justify-center gap-3 overflow-hidden rounded-lg border border-primary bg-primary/10 px-7 py-4 sm:py-3.5 font-mono text-sm text-primary transition-all duration-500 hover:text-primary-foreground active:scale-[0.98]"
        >
          <span className="relative z-10">Connect GitHub — it&apos;s free</span>
          <span className="relative z-10 transition-transform duration-300 group-hover:translate-x-1">→</span>
          <span className="absolute inset-0 -translate-x-full bg-primary transition-transform duration-500 group-hover:translate-x-0" />
        </button>
        <div className="font-mono text-xs text-muted-foreground">
          Includes private repos (you&apos;ll authorize on GitHub).
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card/60 glass p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 font-mono text-[11px] text-primary">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary" />
            <span className="uppercase tracking-widest">Connected</span>
            {login ? <span className="text-primary/80 font-semibold">@{login}</span> : null}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div className="text-lg font-semibold">GitHub linked</div>
            {login ? (
              <span className="rounded-full border border-border bg-secondary/50 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
                @{login}
              </span>
            ) : null}
          </div>
          <div className="mt-2 text-sm text-muted-foreground">
            Generate your first identity snapshot from your repo activity.
          </div>
        </div>

        <button
          onClick={() => signOut({ callbackUrl: "/" })}
          disabled={busy}
          className={cn(
            "rounded-lg border border-border bg-secondary/50 px-4 py-2 font-mono text-xs text-muted-foreground transition-all duration-300 hover:border-destructive/50 hover:text-destructive",
            busy && "opacity-60 cursor-not-allowed",
          )}
        >
          Disconnect
        </button>
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 font-mono text-sm text-destructive-foreground">
          {error}
        </div>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <label className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Email (optional)
          </label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="mt-2 w-full rounded-lg border border-input bg-background/50 px-4 py-3 font-mono text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-ring"
            inputMode="email"
            autoComplete="email"
            disabled={busy || phase !== "idle"}
          />
          <div className="mt-2 font-mono text-xs text-muted-foreground">
            Used for product updates. You can opt out anytime.
          </div>
        </div>

        <button
          onClick={onGenerate}
          disabled={busy || phase !== "idle"}
          className={cn(
            "group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-lg border border-primary bg-primary/10 px-6 py-3 font-mono text-sm text-primary transition-all duration-500 hover:text-primary-foreground sm:self-center active:scale-[0.98]",
            (busy || phase !== "idle") && "opacity-60 cursor-not-allowed",
          )}
        >
          <span className="relative z-10">
            {phase === "checking" ? "Preparing…" : phase === "generating" ? "Generating…" : "Generate my card →"}
          </span>
          <span className="absolute inset-0 -translate-x-full bg-primary transition-transform duration-500 group-hover:translate-x-0" />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {phase === "generating" ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="rounded-lg border border-border bg-secondary/50 px-4 py-2 font-mono text-xs text-muted-foreground transition-all duration-300 hover:border-destructive/50 hover:text-destructive"
          >
            Cancel generation
          </button>
        ) : null}
        <button
          type="button"
          onClick={onSwitchAccount}
          disabled={busy}
          className={cn(
            "rounded-lg border border-border bg-secondary/50 px-4 py-2 font-mono text-xs text-muted-foreground transition-all duration-300 hover:border-border hover:bg-secondary",
            busy && "opacity-60 cursor-not-allowed",
          )}
        >
          Switch GitHub account
        </button>
        <div className="font-mono text-xs text-muted-foreground">
          This signs you out of the app, then takes you to GitHub logout.
        </div>
      </div>
    </div>
  );
}
