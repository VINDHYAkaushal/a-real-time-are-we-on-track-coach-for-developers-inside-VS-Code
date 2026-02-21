"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export function RecruiterCreateCompany() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");

  const suggestedSlug = useMemo(() => {
    const s = (slug || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+/, "")
      .replace(/-+$/, "")
      .slice(0, 40);
    return s;
  }, [name, slug]);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />
      <main className="relative mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-20">
        <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER WORKSPACE</div>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">
          Create your company pool.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-white/65">
          This is where you collate candidates and triage by BuildScore + proven stack.
        </p>

        <div className="mt-8 rounded-2xl border border-white/12 bg-white/[0.03] p-6">
          <label className="block text-xs font-semibold tracking-widest text-white/55">
            COMPANY NAME
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Acme"
            className="mt-2 w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
          />

          <label className="mt-6 block text-xs font-semibold tracking-widest text-white/55">
            WORKSPACE SLUG (PUBLIC INTAKE URL)
          </label>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="acme"
            className="mt-2 w-full rounded-xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20"
          />
          <div className="mt-2 text-xs text-white/45">
            Intake page will be: <span className="text-white/70">/c/{suggestedSlug || "acme"}</span>
          </div>

          <div className="mt-8 flex items-center gap-3">
            <button
              type="button"
              disabled={state === "saving" || !name.trim()}
              className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
              onClick={async () => {
                try {
                  setState("saving");
                  const res = await fetch("/api/company/create", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ name, slug: suggestedSlug }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json?.error ?? "Failed");
                  setState("idle");
                  router.refresh();
                } catch {
                  setState("error");
                  setTimeout(() => setState("idle"), 1500);
                }
              }}
            >
              {state === "saving" ? "Creating…" : state === "error" ? "Failed" : "Create workspace"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

