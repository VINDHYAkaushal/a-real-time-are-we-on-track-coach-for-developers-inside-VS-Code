"use client";

import { useState } from "react";

export function IntakeForm(props: { companySlug: string }) {
  const [usernameOrUrl, setUsernameOrUrl] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  return (
    <div className="flex flex-col gap-4">
      <label className="text-xs font-semibold tracking-widest text-white/55">DEV PULSE LINK OR GITHUB USERNAME</label>
      <input
        value={usernameOrUrl}
        onChange={(e) => setUsernameOrUrl(e.target.value)}
        placeholder="devpulse.io/yourname or yourname"
        className="w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="text-xs font-semibold tracking-widest text-white/55">EMAIL (OPTIONAL)</label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            className="mt-2 w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
          />
        </div>
        <div>
          <label className="text-xs font-semibold tracking-widest text-white/55">NOTE (OPTIONAL)</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Role, availability, anything…"
            className="mt-2 w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
          />
        </div>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          disabled={state === "sending" || !usernameOrUrl.trim()}
          className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
          onClick={async () => {
            try {
              setState("sending");
              const res = await fetch("/api/intake", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  companySlug: props.companySlug,
                  usernameOrUrl,
                  email: email || undefined,
                  note: note || undefined,
                }),
              });
              const json = await res.json();
              if (!res.ok) throw new Error(json?.error ?? "Failed");
              setState("done");
            } catch {
              setState("error");
              setTimeout(() => setState("idle"), 1500);
            }
          }}
        >
          {state === "sending" ? "Submitting…" : state === "done" ? "Submitted" : state === "error" ? "Failed" : "Submit"}
        </button>
        {state === "done" ? (
          <div className="text-sm text-white/65">Added to the company pool.</div>
        ) : null}
      </div>
    </div>
  );
}

