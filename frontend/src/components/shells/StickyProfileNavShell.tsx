import Link from "next/link";
import type { ReactNode } from "react";

type Crumb = { label: string; href?: string };

export function StickyProfileNavShell({
  crumbs,
  right,
  children,
}: {
  crumbs: Crumb[];
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground font-mono selection:bg-primary/20">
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

      <nav className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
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
          </div>
          <div className="flex items-center gap-2">{right}</div>
        </div>
      </nav>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}

