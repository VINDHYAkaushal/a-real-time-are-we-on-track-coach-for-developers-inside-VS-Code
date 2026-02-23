"use client";

import * as React from "react";
import { signIn, useSession } from "next-auth/react";

export function NavAuthButton() {
  const { data: session, status } = useSession();
  const login = session?.githubLogin ?? null;

  if (status === "loading") {
    return (
      <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-white/60">
        Loading…
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <button
        type="button"
        onClick={() => signIn("github", { callbackUrl: "/?autogen=1" })}
        className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-black transition hover:bg-zinc-100"
      >
        Connect GitHub
      </button>
    );
  }

  return (
    <a
      href={login ? `/${encodeURIComponent(login)}` : "/"}
      className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 transition hover:border-white/25 hover:bg-white/10"
    >
      {login ? `@${login}` : "Connected"}
    </a>
  );
}

