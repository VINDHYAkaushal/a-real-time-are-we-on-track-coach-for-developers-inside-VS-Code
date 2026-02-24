import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { MOCK_ACHIEVEMENTS } from "@/lib/signals/mockAchievements";
import { SignalScoreCard } from "@/components/achievements/SignalScoreCard";
import { AchievementCard } from "@/components/achievements/AchievementCard";
import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import { readLatestSnapshot } from "@/lib/snapshotStore";
import { timeAgo } from "@/lib/timeAgo";

export default async function AchievementsPage() {
  const session = await getServerSession(authOptions);
  const username = session?.githubLogin ?? undefined;
  const latest = username ? await readLatestSnapshot(username) : null;
  const syncLabel = latest?.dataFreshness ? `synced ${timeAgo(latest.dataFreshness)}` : latest ? "synced" : undefined;

  const unlocked = MOCK_ACHIEVEMENTS.filter((a) => a.currentTier > 0);
  const locked = MOCK_ACHIEVEMENTS.filter((a) => a.currentTier === 0);

  return (
    <StickyProfileNavShell
      crumbs={[
        { label: "devpulse.io", href: "/" },
        ...(username ? [{ label: username, href: `/${encodeURIComponent(username)}` }] : []),
        { label: "achievements" },
      ]}
      username={username}
      syncLabel={syncLabel}
      isOwner={!!username}
    >
      <header className="max-w-3xl animate-fade-in-up">
        <h1 className="text-3xl font-bold tracking-tight">Verified Engineering Signals</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Signals derived from commit history, PR behavior, and repository structure — designed to be readable,
          explainable, and verifiable.
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          Each signal includes raw evidence and an interpretation layer.
        </p>
      </header>

      <div className="mt-8 animate-fade-in-up stagger-2">
        <SignalScoreCard achievements={MOCK_ACHIEVEMENTS} />
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-semibold tracking-tight">Detected Signals</h2>
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {unlocked.map((a) => (
            <AchievementCard key={a.id} {...a} />
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold tracking-tight text-muted-foreground">Locked Signals</h2>
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {locked.map((a) => (
            <AchievementCard key={a.id} {...a} />
          ))}
        </div>
      </section>
    </StickyProfileNavShell>
  );
}

