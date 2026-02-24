import { Lock } from "lucide-react";
import type { AchievementSignal, SignalTier } from "@/lib/signals/types";

function tierLabel(tier: SignalTier): string {
  switch (tier) {
    case 0:
      return "Not detected";
    case 1:
      return "Emerging";
    case 2:
      return "Established";
    case 3:
      return "Strong";
    case 4:
      return "Exceptional";
  }
}

function tierClass(tier: SignalTier): string {
  switch (tier) {
    case 0:
      return "text-muted-foreground";
    case 1:
      return "text-emerald-300";
    case 2:
      return "text-primary";
    case 3:
      return "text-emerald-400";
    case 4:
      return "text-emerald-200";
  }
}

export function AchievementCard(a: AchievementSignal) {
  const locked = a.currentTier === 0;
  const isMax = a.currentTier === a.maxTier;

  return (
    <section
      className={[
        "rounded-xl border bg-card/40 p-6 hover-lift",
        locked ? "border-border/30 opacity-70" : "border-border/50 hover:border-primary/30 hover:bg-card/60",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className={["text-lg font-semibold tracking-tight", locked ? "text-muted-foreground" : "text-foreground"].join(" ")}>
              {a.title}
            </h3>
            {locked && <Lock className="h-4 w-4 text-muted-foreground" />}
          </div>

          <div className="mt-1 text-xs text-muted-foreground">
            Tier {a.currentTier} / {a.maxTier} •{" "}
            <span className={tierClass(a.currentTier)}>{a.tierName || tierLabel(a.currentTier)}</span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="rounded-md border border-primary/30 bg-primary/10 px-2 py-1 font-mono text-xs text-primary">
            +{a.points} pts
          </div>
          {isMax && !locked && (
            <div className="rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 font-mono text-[10px] text-emerald-300">
              MAX TIER
            </div>
          )}
        </div>
      </div>

      {/* Tier progress bar */}
      <div className="mt-4">
        <div className="flex gap-1.5">
          {Array.from({ length: a.maxTier }).map((_, i) => {
            const filled = i + 1 <= a.currentTier;
            return (
              <div
                key={i}
                className={["h-1.5 flex-1 rounded-full", filled ? "bg-primary" : "bg-border/50"].join(" ")}
              />
            );
          })}
        </div>
      </div>

      {/* Next tier requirement */}
      {!locked && !isMax && a.nextTierRequirement && (
        <div className="mt-4 rounded-lg border border-border/50 bg-background/40 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
            Next tier requirement
          </div>
          <div className="mt-1 text-sm text-muted-foreground">{a.nextTierRequirement}</div>
        </div>
      )}

      <div className="mt-5 border-t border-border/30 pt-4">
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
          {locked ? "Criteria" : "Evidence"}
        </div>
        <ul className="mt-3 space-y-2">
          {a.evidence.map((e) => (
            <li key={e} className="flex gap-2 text-sm text-muted-foreground">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
              <span className="min-w-0">{e}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5">
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
          {locked ? "Description" : "AI analysis"}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a.analysis}</p>
      </div>

      {!locked && a.rawData && (
        <details className="mt-5 border-t border-border/30 pt-4">
          <summary className="cursor-pointer select-none text-xs text-muted-foreground hover:text-primary">
            View raw evidence →
          </summary>
          <pre className="mt-3 overflow-auto rounded-lg border border-border/50 bg-background/40 p-3 text-xs text-muted-foreground">
            {JSON.stringify(a.rawData, null, 2)}
          </pre>
        </details>
      )}
    </section>
  );
}

