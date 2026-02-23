"use client";

import { signOut } from "next-auth/react";

export function SignOutButton() {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/" })}
      className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
    >
      Sign out
    </button>
  );
}
