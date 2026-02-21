"use client";

import { signIn, signOut } from "next-auth/react";

export function SignInButton(props: { callbackUrl?: string } = {}) {
  return (
    <button
      className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
      onClick={() => signIn("github", { callbackUrl: props.callbackUrl ?? "/" })}
      type="button"
    >
      Connect GitHub
    </button>
  );
}

export function SignOutButton() {
  return (
    <button
      className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
      onClick={() => signOut({ callbackUrl: "/" })}
      type="button"
    >
      Sign out
    </button>
  );
}

