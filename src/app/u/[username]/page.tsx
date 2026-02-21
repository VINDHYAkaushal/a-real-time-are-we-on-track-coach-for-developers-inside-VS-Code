import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { Heatmap } from "@/components/Heatmap";

export const dynamic = "force-dynamic";

type Profile = { login: string; name: string | null; avatarUrl: string; url: string };
type SubScores = {
  consistency: number;
  velocity: number;
  breadth: number;
  depth: number;
  community: number;
};
type Metrics = {
  recentDays: number;
  recentTotalContributions: number;
  recentActiveDays: number;
  recentLongestStreak: number;
  recentActiveWeeks: number;
  recentPRs: number;
  recentReviews: number;
  yearTotalContributions: number;
  followers: number;
  profile?: Profile;
};
type Language = { name: string; size: number; pct: number };
type Artifact = {
  name: string;
  url: string;
  description: string | null;
  stars: number;
  forks: number;
  primaryLanguage: string | null;
  pushedAt: string | null;
  diskUsage: number | null;
  tier: "S" | "A" | "B" | "C";
  score: number;
};
type Calendar = {
  recent: { date: string; count: number }[];
  year: { date: string; count: number }[];
};

function scoreTier(score: number): "S" | "A" | "B" | "C" {
  if (score >= 850) return "S";
  if (score >= 700) return "A";
  if (score >= 500) return "B";
  return "C";
}

export default async function UserCardPage(props: { params: Promise<{ username: string }> }) {
  const params = await props.params;
  const username = params.username;

  const snap = await prisma.snapshot.findFirst({
    where: { username },
    orderBy: { computedAt: "desc" },
  });

  if (!snap) notFound();

  const metrics = snap.metrics as unknown as Metrics;
  const profile = metrics?.profile;

  const sub = snap.subScores as unknown as SubScores;
  const languages = (snap.languageMix as unknown as Language[]) ?? [];
  const artifacts = (snap.topArtifacts as unknown as Artifact[]) ?? [];
  const calendar = snap.calendar as unknown as Calendar;

  const buildScore = snap.buildScore;
  const tier = scoreTier(buildScore);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto w-full max-w-5xl px-6 py-14">
        <header className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 overflow-hidden rounded-full border border-white/15 bg-white/5">
              {profile?.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt=""
                  width={56}
                  height={56}
                  className="h-full w-full object-cover"
                />
              ) : null}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-xl font-semibold tracking-tight">
                  {profile?.name ?? profile?.login ?? username}
                </h1>
                <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-semibold tracking-wide">
                  VERIFIED · GITHUB
                </span>
              </div>
              <div className="mt-1 flex items-center gap-3 text-sm text-white/60">
                <span className="truncate">@{profile?.login ?? username}</span>
                {profile?.url ? (
                  <Link className="text-white/70 hover:text-white" href={profile.url} target="_blank">
                    GitHub →
                  </Link>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <CopyLinkButton path={`/u/${username}`} />
          </div>
        </header>

        <section className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-xs font-semibold tracking-widest text-white/55">
                    BUILDSCORE
                  </div>
                  <div className="mt-2 flex items-baseline gap-3">
                    <div className="text-5xl font-semibold tracking-tight">{buildScore}</div>
                    <div className="text-sm font-semibold text-white/70">/ 1000</div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <div className="text-xs font-semibold tracking-widest text-white/55">
                    TIER
                  </div>
                  <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-2xl font-semibold">
                    {tier}
                  </div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">
                    CONSISTENCY
                  </div>
                  <div className="mt-1 text-xl font-semibold">{sub?.consistency ?? 0}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">
                    VELOCITY
                  </div>
                  <div className="mt-1 text-xl font-semibold">{sub?.velocity ?? 0}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">
                    BREADTH
                  </div>
                  <div className="mt-1 text-xl font-semibold">{sub?.breadth ?? 0}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">
                    DEPTH
                  </div>
                  <div className="mt-1 text-xl font-semibold">{sub?.depth ?? 0}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">
                    COMMUNITY
                  </div>
                  <div className="mt-1 text-xl font-semibold">{sub?.community ?? 0}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">
                    ACTIVE DAYS (90D)
                  </div>
                  <div className="mt-1 text-xl font-semibold">
                    {metrics?.recentActiveDays ?? 0}
                  </div>
                </div>
              </div>

              <details className="mt-6 rounded-xl border border-white/10 bg-black/30 p-4">
                <summary className="cursor-pointer select-none text-sm font-semibold text-white/80">
                  How the score is calculated
                </summary>
                <div className="mt-3 text-sm leading-6 text-white/70">
                  BuildScore (0–1000) = (Consistency×0.30 + Velocity×0.25 + Breadth×0.20 +
                  Depth×0.15 + Community×0.10) × 10.
                </div>
              </details>
            </div>
          </div>

          <div className="md:col-span-7">
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold tracking-widest text-white/55">
                  CONSISTENCY GRID (LAST ~6 MONTHS)
                </div>
                <div className="text-xs text-white/55">
                  Total (90D): {metrics?.recentTotalContributions ?? 0}
                </div>
              </div>
              <div className="mt-4 overflow-x-auto">
                <Heatmap days={calendar?.recent ?? []} weeks={26} />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">
                    LONGEST STREAK
                  </div>
                  <div className="mt-1 text-lg font-semibold">{metrics?.recentLongestStreak ?? 0}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">
                    PRs (90D)
                  </div>
                  <div className="mt-1 text-lg font-semibold">{metrics?.recentPRs ?? 0}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">
                    REVIEWS (90D)
                  </div>
                  <div className="mt-1 text-lg font-semibold">{metrics?.recentReviews ?? 0}</div>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
                <div className="text-xs font-semibold tracking-widest text-white/55">
                  SKILL FINGERPRINT
                </div>
                <div className="mt-4 flex flex-col gap-2">
                  {languages.length ? (
                    languages.map((l) => (
                      <div key={l.name} className="flex items-center gap-3">
                        <div className="w-24 truncate text-xs font-semibold text-white/80">
                          {l.name}
                        </div>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full bg-white/60"
                            style={{ width: `${Math.min(100, l.pct)}%` }}
                          />
                        </div>
                        <div className="w-12 text-right text-xs text-white/60">
                          {l.pct}%
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-sm text-white/60">No language data yet.</div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
                <div className="text-xs font-semibold tracking-widest text-white/55">
                  TOP ARTIFACTS
                </div>
                <div className="mt-4 flex flex-col gap-3">
                  {artifacts.length ? (
                  artifacts.map((a) => (
                      <Link
                        key={a.url}
                        href={a.url}
                        target="_blank"
                        className="group rounded-xl border border-white/10 bg-black/30 p-4 hover:border-white/25"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">
                              {a.name}
                            </div>
                            <div className="mt-1 line-clamp-2 text-xs text-white/60">
                              {a.description ?? "—"}
                            </div>
                          </div>
                          <div className="shrink-0 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-xs font-semibold">
                            {a.tier}
                          </div>
                        </div>
                        <div className="mt-3 flex items-center gap-3 text-xs text-white/60">
                          <span>★ {a.stars}</span>
                          <span>⑂ {a.forks}</span>
                          <span className="truncate">{a.primaryLanguage ?? "—"}</span>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="text-sm text-white/60">No artifacts yet.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="mt-14 flex flex-col gap-2 text-xs text-white/45">
          <div>DevPulse / Sploink — verified behavioral telemetry from GitHub.</div>
          <div>
            Snapshot:{" "}
            <span className="text-white/60">{snap.computedAt.toISOString()}</span>
          </div>
        </footer>
      </main>
    </div>
  );
}

