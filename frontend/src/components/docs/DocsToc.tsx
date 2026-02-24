"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

export type TocItem = { id: string; text: string; depth: 2 | 3; number?: string };

type Variant = "top" | "sidebar";

function scrollToHeading(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  history.replaceState(null, "", `#${encodeURIComponent(id)}`);
}

export function DocsToc({ items, variant = "top" }: { items: TocItem[]; variant?: Variant }) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const ids = useMemo(() => items.map((i) => i.id).filter(Boolean), [items]);

  useEffect(() => {
    if (!ids.length) return;

    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (!elements.length) return;

    const obs = new IntersectionObserver(
      (entries) => {
        // Pick the closest visible heading near the top.
        const visible = entries.filter((e) => e.isIntersecting);
        if (!visible.length) return;
        visible.sort((a, b) => (a.boundingClientRect.top ?? 0) - (b.boundingClientRect.top ?? 0));
        const id = (visible[0]?.target as HTMLElement | undefined)?.id;
        if (id) setActiveId(id);
      },
      {
        root: null,
        // Bias toward headings as they approach the top.
        rootMargin: "-18% 0px -72% 0px",
        threshold: [0, 1],
      },
    );

    for (const el of elements) obs.observe(el);
    return () => obs.disconnect();
  }, [ids]);

  if (!items.length) return null;

  if (variant === "sidebar") {
    return (
      <aside className="hidden xl:block">
        <div className="sticky top-[72px]">
          <div className="rounded-xl border border-border/50 bg-card/30 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              On this page
            </div>
            <div className="mt-3 max-h-[calc(100vh-140px)] overflow-y-auto pr-1">
              <nav className="space-y-1">
                {items.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => scrollToHeading(i.id)}
                    className={cn(
                      "block w-full rounded-md px-2 py-1 text-left text-xs transition-colors",
                      i.depth === 3 ? "ml-2 w-[calc(100%-0.5rem)]" : "",
                      activeId === i.id
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-card/40 hover:text-primary",
                    )}
                  >
                    <span className="mr-2 font-mono opacity-70">{i.number ?? ""}</span>
                    {i.text}
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // Top-of-page TOC (the "scrolling doc" feel).
  return (
    <details open className="rounded-xl border border-border/50 bg-card/30 p-4">
      <summary className="cursor-pointer list-none select-none">
        <div className="flex items-center justify-between gap-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
            Table of contents
          </div>
          <div className="font-mono text-[10px] text-muted-foreground">click to jump • scroll to follow</div>
        </div>
      </summary>

      <div className="mt-3">
        <div className="flex flex-wrap gap-2">
          {items.map((i) => (
            <button
              key={i.id}
              type="button"
              onClick={() => scrollToHeading(i.id)}
              className={cn(
                "group inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors",
                i.depth === 3 ? "ml-2" : "",
                activeId === i.id
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/50 bg-card/40 text-muted-foreground hover:border-primary/30 hover:text-foreground",
              )}
            >
              {i.number ? (
                <span className="font-mono text-[10px] opacity-70 group-hover:opacity-90">{i.number}</span>
              ) : null}
              <span className="text-left">{i.text}</span>
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}

