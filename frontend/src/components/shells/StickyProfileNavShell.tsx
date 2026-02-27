import Link from "next/link";
import type { ReactNode } from "react";
import { ShareCardModal } from "@/components/ShareCardModal";
import { RefreshProfileButton } from "@/components/RefreshProfileButton";
import { SignOutButton } from "@/components/SignOutButton";

type Crumb = { label: string; href?: string };

function isAllowlistedAdmin(username?: string) {
  if (!username) return false;
  const raw = process.env.ADMIN_GITHUB_LOGINS ?? "";
  const allow = raw
    .split(/[,\s]+/g)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allow.includes(username.trim().toLowerCase());
}

export function StickyProfileNavShell({
  crumbs,
  username,
  syncLabel,
  isOwner,
  buildScore,
  archetype,
  hideNav,
  right,
  children,
}: {
  crumbs: Crumb[];
  username?: string;
  syncLabel?: string;
  isOwner?: boolean;
  buildScore?: number;
  archetype?: string;
  hideNav?: boolean;
  right?: ReactNode;
  children: ReactNode;
}) {
  const showAdmin = isAllowlistedAdmin(username);
  return (
    <div className="dark relative min-h-screen overflow-hidden bg-background text-foreground font-mono selection:bg-primary/20">
      {/* Scanline overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-50 opacity-[0.03]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(0,0,0,0.35) 3px, rgba(0,0,0,0.35) 6px)",
        }}
      />
      {/* Grid overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(to right, var(--border) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />

      {hideNav ? null : (
        <nav className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
            {/* Left: breadcrumbs */}
            <div className="flex items-center gap-2 text-sm">
              {crumbs.map((c, idx) => (
                <span key={`${c.label}-${idx}`} className="flex items-center gap-2">
                  {idx === 0 ? null : <span className="text-muted-foreground/40">/</span>}
                  {c.href ? (
                    <Link href={c.href} className="text-muted-foreground hover:text-primary transition-colors">
                      {c.label}
                    </Link>
                  ) : (
                    <span className="text-foreground">{c.label}</span>
                  )}
                </span>
              ))}

              {syncLabel ? (
                <span className="ml-2 flex items-center gap-1.5 text-xs text-emerald-400">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {syncLabel}
                </span>
              ) : null}
            </div>

            {/* Center: primary navigation */}
            <div className="hidden flex-1 items-center justify-center gap-2 md:flex">
              <Link
                href="/achievements"
                className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                achievements
              </Link>
              <Link
                href="/signal-hub"
                className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                marketplace
              </Link>
              {showAdmin ? (
                <Link
                  href="/admin"
                  className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  admin
                </Link>
              ) : null}
              <Link
                href="/docs"
                className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                docs
              </Link>
            </div>

            {/* Right: actions */}
            <div className="flex items-center gap-2">
              {username ? <ShareCardModal username={username} buildScore={buildScore} archetype={archetype} /> : null}
              {isOwner ? <RefreshProfileButton /> : null}
              {isOwner ? (
                <Link
                  href="/extension"
                  className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  extension
                </Link>
              ) : null}
              {isOwner ? <SignOutButton /> : null}
              {showAdmin ? (
                <Link
                  href="/admin"
                  className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary md:hidden"
                >
                  admin
                </Link>
              ) : null}
              <Link
                href="/docs"
                className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary md:hidden"
              >
                docs
              </Link>

              {username ? (
                <a
                  href={`https://github.com/${encodeURIComponent(username)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  github
                </a>
              ) : null}

              {right}
            </div>
          </div>
        </nav>
      )}

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}

