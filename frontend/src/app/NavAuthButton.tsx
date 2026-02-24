"use client";

import * as React from "react";
import { signIn, useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavAuthButton() {
  const { data: session, status } = useSession();
  const login = session?.githubLogin ?? null;
  const pathname = usePathname();
  const callbackUrl = pathname === "/extension" ? "/extension" : "/welcome";

  if (status === "loading") {
    return (
      <div className="rounded-lg border border-border bg-secondary/50 px-4 py-2 font-mono text-xs text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <button
        type="button"
        onClick={() => signIn("github", { callbackUrl })}
        className={cn(
          "border-glow inline-flex items-center gap-2 rounded-lg border border-primary/50 bg-primary/10 px-4 py-2",
          "font-mono text-xs text-primary transition-all duration-300",
          "hover:border-primary hover:bg-primary hover:text-primary-foreground",
        )}
      >
        Connect GitHub
      </button>
    );
  }

  return (
    <a
      href={login ? `/${encodeURIComponent(login)}` : "/"}
      className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary/50 px-4 py-2 font-mono text-xs text-muted-foreground transition-all duration-300 hover:border-primary/50 hover:text-primary"
    >
      {login ? `@${login}` : "Connected"}
    </a>
  );
}
