import { Trophy } from "lucide-react";
import type { AchievementSignal } from "@/lib/signals/types";

export function SignalScoreCard({ achievements }: { achievements: AchievementSignal[] }) {
  const unlocked = achievements.filter((a) => a.currentTier > 0);
  const currentPoints = unlocked.reduce((sum, a) => sum + a.points, 0);
  const maxPoints = Math.max(1, achievements.reduce((sum, a) => sum + a.points, 0));
  const pct = Math.min(100, Math.max(0, Math.round((currentPoints / maxPoints) * 100)));

  return (
    <section className="rounded-xl border border-border/50 bg-card/40 p-6 hover-lift">
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary">
          <Trophy className="h-5 w-5" />
        </div>

        <div className="flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
            Signal score
          </div>

          <div className="mt-1 flex items-baseline gap-2">
            <div className="text-3xl font-bold text-primary">{currentPoints}</div>
            <div className="text-sm text-muted-foreground">/ {maxPoints}</div>
            <div className="ml-auto font-mono text-xs text-muted-foreground">{pct}%</div>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-border/50">
            <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <div className="rounded-lg border border-border/50 bg-background/40 p-3">
              <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Unlocked</div>
              <div className="mt-1 font-semibold">{unlocked.length}</div>
            </div>
            <div className="rounded-lg border border-border/50 bg-background/40 p-3">
              <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Locked</div>
              <div className="mt-1 font-semibold text-muted-foreground">
                {achievements.length - unlocked.length}
              </div>
            </div>
            <div className="rounded-lg border border-border/50 bg-background/40 p-3">
              <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Total</div>
              <div className="mt-1 font-semibold">{achievements.length}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

