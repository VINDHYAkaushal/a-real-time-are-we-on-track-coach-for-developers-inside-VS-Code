"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

function shouldRunNow(key: string, ttlMs: number) {
  try {
    const raw = sessionStorage.getItem(key);
    const ts = raw ? Number(raw) : 0;
    if (Number.isFinite(ts) && ts > 0 && Date.now() - ts < ttlMs) return false;
    sessionStorage.setItem(key, String(Date.now()));
    return true;
  } catch {
    return true;
  }
}

export function AutoSyncCard(props: {
  username: string;
  enabled: boolean;
  reason: "missing_language_signal" | "none";
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "syncing" | "done">("idle");

  // Versioned key so we can re-run autosync after scoring/model changes.
  const storageKey = useMemo(() => `autosync:snapshot:v2:${props.username}`, [props.username]);

  useEffect(() => {
    if (!props.enabled) return;
    if (props.reason === "none") return;
    if (state !== "idle") return;
    if (!shouldRunNow(storageKey, 5 * 60 * 1000)) return; // 5 min guard

    let cancelled = false;
    (async () => {
      try {
        setState("syncing");
        const res = await fetch("/api/sync", { method: "POST" });
        const json = (await res.json().catch(() => null)) as { username?: unknown; error?: unknown } | null;
        if (!res.ok) throw new Error(typeof json?.error === "string" ? json.error : "Sync failed");
        if (cancelled) return;
        const u = typeof json?.username === "string" && json.username ? json.username : props.username;
        router.replace(`/${encodeURIComponent(u)}`);
        router.refresh();
        setState("done");
      } catch {
        // Silent fail: user can still click the normal button.
        setState("done");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [props.enabled, props.reason, props.username, router, state, storageKey]);

  if (!props.enabled || props.reason === "none") return null;
  if (state !== "syncing") return null;

  return (
    <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-4 text-sm text-white/70">
      Refreshing snapshot to populate charts…
    </div>
  );
}

