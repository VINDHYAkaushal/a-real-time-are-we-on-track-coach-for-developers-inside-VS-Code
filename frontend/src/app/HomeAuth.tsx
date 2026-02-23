"use client";

import * as React from "react";
import { signIn, signOut, useSession } from "next-auth/react";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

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
      setError(e instanceof Error ? e.message : "Couldn’t start account switch. Try again.");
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
        setError(e instanceof Error ? e.message : "Couldn’t generate your card. Try again.");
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

        // Fresh OAuth return: if you already have a snapshot, jump straight to it.
        // Otherwise, generate immediately.
        clearAutogenParam();
        if (json.hasSnapshot && json.profileUrl) {
          window.location.assign(json.profileUrl);
          return;
        }
        await onGenerate();
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Couldn’t load your status.");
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
      <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-white/60">
        Checking session…
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => signIn("github", { callbackUrl: "/?autogen=1" })}
          className="rounded-full bg-white px-7 py-3 text-sm font-semibold text-black transition hover:bg-zinc-100"
        >
          Connect GitHub — it&apos;s free
        </button>
        <div className="text-xs text-white/45">Includes private repos (you’ll authorize on GitHub).</div>
      </div>
    );
  }

  return (
    <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="text-xs font-semibold tracking-widest text-white/55">CONNECTED</div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div className="text-lg font-semibold">GitHub linked</div>
            {login ? (
              <span className="rounded-full border border-white/12 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-white/70">
                @{login}
              </span>
            ) : null}
          </div>
          <div className="mt-2 text-sm text-white/55">
            Generate your first identity snapshot from your repo activity.
          </div>
        </div>

        <button
          onClick={() => signOut({ callbackUrl: "/" })}
          disabled={busy}
          className={cx(
            "rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 hover:border-white/25 hover:bg-white/10",
            busy && "opacity-60 cursor-not-allowed",
          )}
        >
          Disconnect
        </button>
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">
          {error}
        </div>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <label className="text-xs font-semibold tracking-widest text-white/55">EMAIL (optional)</label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="mt-2 w-full rounded-xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none focus:border-white/25"
            inputMode="email"
            autoComplete="email"
            disabled={busy || phase !== "idle"}
          />
          <div className="mt-2 text-xs text-white/45">Used for product updates. You can opt out anytime.</div>
        </div>

        <button
          onClick={onGenerate}
          disabled={busy || phase !== "idle"}
          className={cx(
            "rounded-full bg-white px-6 py-3 text-sm font-semibold text-black hover:bg-zinc-100 sm:self-center",
            (busy || phase !== "idle") && "opacity-60 cursor-not-allowed",
          )}
        >
          {phase === "checking" ? "Preparing…" : phase === "generating" ? "Generating…" : "Generate my card →"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {phase === "generating" ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 hover:border-white/25 hover:bg-white/10"
          >
            Cancel generation
          </button>
        ) : null}
        <button
          type="button"
          onClick={onSwitchAccount}
          disabled={busy}
          className={cx(
            "rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 hover:border-white/25 hover:bg-white/10",
            busy && "opacity-60 cursor-not-allowed",
          )}
        >
          Switch GitHub account
        </button>
        <div className="text-xs text-white/45">
          This signs you out of the app, then takes you to GitHub logout.
        </div>
      </div>
    </div>
  );
}

