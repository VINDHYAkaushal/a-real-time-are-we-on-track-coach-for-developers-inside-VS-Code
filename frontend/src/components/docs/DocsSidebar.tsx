"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { DocMeta } from "@/lib/docs";
import { cn } from "@/lib/utils";

export function DocsSidebar({ docs }: { docs: DocMeta[] }) {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:block">
      <div className="sticky top-[72px]">
        <div className="rounded-xl border border-border/50 bg-card/30 p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
            Docs
          </div>
          <div className="mt-3 max-h-[calc(100vh-140px)] overflow-y-auto pr-1">
            <nav className="space-y-1">
              {docs.map((d) => {
                const href = `/docs/${encodeURIComponent(d.slug)}`;
                const active = pathname === href;
                const chapter = String(d.chapter).padStart(2, "0");
                return (
                  <Link
                    key={d.slug}
                    href={href}
                    className={cn(
                      "block rounded-lg border px-3 py-2 text-sm transition-colors",
                      active
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-transparent text-muted-foreground hover:border-border/50 hover:bg-card/40 hover:text-foreground",
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="font-medium">{d.title}</div>
                      <div className="font-mono text-[10px] opacity-60">{chapter}</div>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] opacity-70">{d.filename}</div>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </div>
    </aside>
  );
}

