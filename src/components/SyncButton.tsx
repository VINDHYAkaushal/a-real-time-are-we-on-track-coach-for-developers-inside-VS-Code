"use client";

import { useState } from "react";

export function SyncButton() {
  const [state, setState] = useState<"idle" | "syncing" | "error">("idle");

  return (
    <button
      type="button"
      className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
      disabled={state === "syncing"}
      onClick={async () => {
        try {
          setState("syncing");
          const res = await fetch("/api/sync", { method: "POST" });
          const json = await res.json();
          if (!res.ok) throw new Error(json?.error ?? "Sync failed");
          setState("idle");
          if (typeof json.username === "string" && json.username.length) {
            window.location.href = `/u/${json.username}`;
          }
        } catch {
          setState("error");
          setTimeout(() => setState("idle"), 2000);
        }
      }}
    >
      {state === "syncing" ? "Syncing…" : state === "error" ? "Failed" : "Generate / Update card"}
    </button>
  );
}

