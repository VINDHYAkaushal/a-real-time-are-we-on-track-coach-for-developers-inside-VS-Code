import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";

import { SignOutButton } from "@/components/AuthControls";
import { AutoSyncCard } from "@/components/AutoSyncCard";
import { Heatmap } from "@/components/Heatmap";
import { ShareBar } from "@/components/ShareBar";
import { BuilderCharts } from "@/components/builder/BuilderCharts";
import { prisma } from "@/lib/prisma";
import { computeTrajectory } from "@/lib/trajectoryEngine";

type Profile = { login: string; name: string | null; avatarUrl: string; url: string };
type SubScores = {
  consistency: number;
  velocity: number;
  breadth: number;
  depth: number;
  community: number;
};
type Metrics = {
  recentTotalContributions: number;
  recentActiveDays: number;
  recentLongestStreak: number;
  recentPRs: number;
  recentReviews: number;
  yearTotalContributions?: number;
  followers?: number;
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
  tier: "S" | "A" | "B" | "C";
  score: number;
};
type Calendar = {
  recent: { date: string; count: number }[];
};

function scoreTier(score: number): "S" | "A" | "B" | "C" {
  if (score >= 850) return "S";
  if (score >= 700) return "A";
  if (score >= 500) return "B";
  return "C";
}

export async function UserCard(props: {
  username: string;
  buildScore: number;
  computedAtIso: string;
  metrics: unknown;
  subScores: unknown;
  languageMix: unknown;
  topArtifacts: unknown;
  calendar: unknown;
  showOwnerControls?: boolean;
  viewerUserId?: string | null;
  panel?: string;
  embed?: boolean;
}) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const baseUrl = host ? `${proto}://${host}` : "http://localhost:3000";

  const metrics = props.metrics as Metrics;
  const profile = metrics?.profile;
  const sub = props.subScores as SubScores;
  const languages = Array.isArray(props.languageMix) ? (props.languageMix as Language[]) : [];
  const artifacts = (props.topArtifacts as Artifact[]) ?? [];
  const calendar = props.calendar as Calendar;

  const trajectory = computeTrajectory({
    dev_id: props.username,
    role: "Unknown",
    skills: languages.slice(0, 6).map((l) => l.name),
    consistency: sub?.consistency ?? 0,
    velocity: sub?.velocity ?? 0,
    breadth: sub?.breadth ?? 0,
    depth: sub?.depth ?? 0,
    community: sub?.community ?? 0,
  });

  const tier = scoreTier(props.buildScore);
  const panelRaw = (props.panel ?? "").trim().toLowerCase();
  const panel: "card" | "jobs" | "applications" =
    panelRaw === "jobs" ? "jobs" : panelRaw === "applications" ? "applications" : "card";

  const canUseTabs = Boolean(!props.embed && props.showOwnerControls);
  const effectivePanel = canUseTabs ? panel : "card";

  const hasLanguageSignal = languages.length > 0;
  const autoSyncEnabled = Boolean(props.showOwnerControls && !props.embed && effectivePanel === "card");
  const autoSyncReason =
    autoSyncEnabled && !hasLanguageSignal ? ("missing_language_signal" as const) : ("none" as const);

  const tabHref = (next: "card" | "jobs" | "applications") => {
    const base = `/${encodeURIComponent(props.username)}`;
    return next === "card" ? base : `${base}?panel=${encodeURIComponent(next)}`;
  };

  let jobsPanel:
    | null
    | {
        jobs: Array<{
          id: string;
          title: string;
          location: string | null;
          description: string | null;
          company: { name: string; slug: string };
        }>;
        appliedByJobId: Map<string, { stage: string; updatedAt: Date }>;
      } = null;

  let applicationsPanel:
    | null
    | Array<{
        id: string;
        stage: string;
        updatedAt: Date;
        job: { id: string; title: string; location: string | null; company: { name: string; slug: string } };
      }> = null;

  if (effectivePanel === "jobs") {
    const jobs = await prisma.job.findMany({
      where: { active: true },
      include: { company: { select: { name: true, slug: true } } },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });

    const appliedByJobId = new Map<string, { stage: string; updatedAt: Date }>();
    if (props.viewerUserId) {
      const applied = await prisma.application.findMany({
        where: { userId: props.viewerUserId, jobId: { in: jobs.map((j) => j.id) } },
        select: { jobId: true, stage: true, updatedAt: true },
        take: 2000,
      });
      for (const a of applied) appliedByJobId.set(a.jobId, { stage: a.stage, updatedAt: a.updatedAt });
    }

    jobsPanel = { jobs, appliedByJobId };
  }

  if (effectivePanel === "applications") {
    if (props.viewerUserId) {
      const apps = await prisma.application.findMany({
        where: { userId: props.viewerUserId },
        include: {
          job: { select: { id: true, title: true, location: true, company: { select: { name: true, slug: true } } } },
        },
        orderBy: { updatedAt: "desc" },
        take: 200,
      });
      applicationsPanel = apps.map((a) => ({ id: a.id, stage: a.stage, updatedAt: a.updatedAt, job: a.job }));
    } else {
      applicationsPanel = [];
    }
  }

  return (
    <div className={["bg-black text-white", props.embed ? "" : "min-h-screen"].join(" ")}>
      <div className={["pointer-events-none fixed inset-0 [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]", props.embed ? "opacity-[0.14]" : "opacity-[0.22]"].join(" ")} />

      <main className={["relative mx-auto w-full max-w-3xl px-6", props.embed ? "py-8" : "py-14"].join(" ")}>
        <header className="flex flex-col gap-6">
          {!props.embed && props.showOwnerControls ? (
            <div className="flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Link className="text-xs font-semibold tracking-widest text-white/55 hover:text-white" href="/">
                  ← Landing
                </Link>
                <div className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.03] p-1 text-xs font-semibold">
                  <Link
                    className={[
                      "rounded-full px-3 py-1",
                      effectivePanel === "card"
                        ? "bg-white/10 text-white"
                        : "text-white/70 hover:bg-white/10 hover:text-white",
                    ].join(" ")}
                    href={tabHref("card")}
                  >
                    Card
                  </Link>
                  <Link
                    className={[
                      "rounded-full px-3 py-1",
                      effectivePanel === "jobs"
                        ? "bg-white/10 text-white"
                        : "text-white/70 hover:bg-white/10 hover:text-white",
                    ].join(" ")}
                    href={tabHref("jobs")}
                  >
                    Jobs
                  </Link>
                  <Link
                    className={[
                      "rounded-full px-3 py-1",
                      effectivePanel === "applications"
                        ? "bg-white/10 text-white"
                        : "text-white/70 hover:bg-white/10 hover:text-white",
                    ].join(" ")}
                    href={tabHref("applications")}
                  >
                    Applications
                  </Link>
                </div>
                <Link
                  className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs font-semibold text-white/75 hover:border-white/25 hover:bg-white/10 hover:text-white"
                  href="/jobs"
                >
                  Public board →
                </Link>
              </div>
              <SignOutButton />
            </div>
          ) : null}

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
                  {profile?.name ?? profile?.login ?? props.username}
                </h1>
                <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-semibold tracking-wide">
                  VERIFIED · GITHUB
                </span>
              </div>
              <div className="mt-1 flex items-center gap-3 text-sm text-white/60">
                <span className="truncate">@{profile?.login ?? props.username}</span>
                {profile?.url ? (
                  <Link className="text-white/70 hover:text-white" href={profile.url} target="_blank">
                    GitHub →
                  </Link>
                ) : null}
              </div>
            </div>
          </div>

          {!props.embed ? (
            <ShareBar
              baseUrl={baseUrl}
              path={`/${encodeURIComponent(props.username)}`}
              label={profile?.name ?? profile?.login ?? props.username}
            />
          ) : null}
        </header>

        {effectivePanel === "jobs" ? (
          <section className={["mt-10 flex flex-col gap-6", props.embed ? "mt-6" : ""].join(" ")}>
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold tracking-widest text-white/55">BUILDER</div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight">Jobs for you</div>
                  <div className="mt-2 text-sm text-white/60">
                    Browse roles and apply with your DevPulse profile.
                  </div>
                </div>
                <Link
                  href="/jobs"
                  className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
                >
                  Open public board →
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4">
                {(jobsPanel?.jobs ?? []).length ? (
                  (jobsPanel!.jobs).slice(0, 50).map((j) => {
                    const app = jobsPanel!.appliedByJobId.get(j.id) ?? null;
                    return (
                      <Link
                        key={j.id}
                        href={`/jobs/${encodeURIComponent(j.id)}`}
                        className="group rounded-xl border border-white/10 bg-black/30 p-4 hover:border-white/25"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold tracking-widest text-white/55">
                              {j.company.name} · /c/{j.company.slug}
                            </div>
                            <div className="mt-2 truncate text-sm font-semibold text-white/90">
                              {j.title}
                            </div>
                            <div className="mt-1 text-xs text-white/55">
                              {j.location ?? "Location flexible"}
                            </div>
                          </div>
                          {app ? (
                            <div className="shrink-0 text-right">
                              <div className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
                                Applied · {app.stage}
                              </div>
                              <div className="mt-1 text-[11px] text-white/45">
                                {app.updatedAt.toLocaleDateString()}
                              </div>
                            </div>
                          ) : null}
                        </div>
                        {j.description ? (
                          <div className="mt-3 line-clamp-2 text-xs leading-5 text-white/60">
                            {j.description}
                          </div>
                        ) : null}
                      </Link>
                    );
                  })
                ) : (
                  <div className="text-sm text-white/60">No active jobs yet.</div>
                )}
              </div>
            </div>
          </section>
        ) : effectivePanel === "applications" ? (
          <section className={["mt-10 flex flex-col gap-6", props.embed ? "mt-6" : ""].join(" ")}>
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold tracking-widest text-white/55">BUILDER</div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight">My applications</div>
                  <div className="mt-2 text-sm text-white/60">Track your stage across roles.</div>
                </div>
                <Link
                  href={tabHref("jobs")}
                  className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
                >
                  Browse jobs →
                </Link>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="text-left text-xs font-semibold tracking-widest text-white/55">
                    <tr>
                      <th className="py-2 pr-4">ROLE</th>
                      <th className="py-2 pr-4">COMPANY</th>
                      <th className="py-2 pr-4">STAGE</th>
                      <th className="py-2 pr-2">UPDATED</th>
                    </tr>
                  </thead>
                  <tbody className="text-white/85">
                    {applicationsPanel && applicationsPanel.length ? (
                      applicationsPanel.map((a) => (
                        <tr key={a.id} className="border-t border-white/10">
                          <td className="py-3 pr-4">
                            <Link
                              className="font-semibold text-white hover:text-white/80"
                              href={`/jobs/${encodeURIComponent(a.job.id)}`}
                            >
                              {a.job.title}
                            </Link>
                            <div className="mt-1 text-xs text-white/45">{a.job.location ?? "Location flexible"}</div>
                          </td>
                          <td className="py-3 pr-4 text-white/70">
                            {a.job.company.name}
                            <div className="mt-1 text-xs text-white/45">/c/{a.job.company.slug}</div>
                          </td>
                          <td className="py-3 pr-4">
                            <span className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80">
                              {a.stage}
                            </span>
                          </td>
                          <td className="py-3 pr-2 text-white/55">
                            {a.updatedAt.toLocaleDateString()}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="py-6 text-white/60" colSpan={4}>
                          No applications yet. Browse jobs to apply.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : (
          <section className={["mt-10 flex flex-col gap-6", props.embed ? "mt-6" : ""].join(" ")}>
          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-xs font-semibold tracking-widest text-white/55">
                  BUILDSCORE
                </div>
                <div className="mt-2 flex items-baseline gap-3">
                  <div className="text-5xl font-semibold tracking-tight">{props.buildScore}</div>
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

          <AutoSyncCard username={props.username} enabled={autoSyncEnabled} reason={autoSyncReason} />

          <BuilderCharts
            subScores={{
              consistency: sub?.consistency ?? 0,
              velocity: sub?.velocity ?? 0,
              breadth: sub?.breadth ?? 0,
              depth: sub?.depth ?? 0,
              community: sub?.community ?? 0,
            }}
            metrics={{
              recentTotalContributions: metrics?.recentTotalContributions ?? 0,
              recentActiveDays: metrics?.recentActiveDays ?? 0,
              recentLongestStreak: metrics?.recentLongestStreak ?? 0,
              recentPRs: metrics?.recentPRs ?? 0,
              recentReviews: metrics?.recentReviews ?? 0,
              yearTotalContributions: (metrics as unknown as { yearTotalContributions?: number })?.yearTotalContributions,
              followers: (metrics as unknown as { followers?: number })?.followers,
            }}
            languages={languages}
            artifacts={artifacts.map((a) => ({ primaryLanguage: a.primaryLanguage }))}
            trajectory={trajectory}
          />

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
        </section>
        )}

        <footer className={["mt-14 flex flex-col gap-2 text-xs text-white/45", props.embed ? "hidden" : ""].join(" ")}>
          <div>DevPulse / Sploink — verified behavioral telemetry from GitHub.</div>
          <div>
            Snapshot: <span className="text-white/60">{props.computedAtIso}</span>
          </div>
        </footer>
      </main>
    </div>
  );
}

