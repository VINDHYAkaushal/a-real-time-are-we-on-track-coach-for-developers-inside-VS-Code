import Link from "next/link";
import { getServerSession } from "next-auth";
import { readLatestSnapshot, readSnapshotHistory } from "@/lib/snapshotStore";
import type { Snapshot } from "@/lib/snapshotTypes";
import { authOptions } from "@/auth";
import { SignOutButton } from "@/components/SignOutButton";

import { ActivityPulse } from "@/components/visuals/ActivityPulse";
import { BehavioralGalaxy3D } from "@/components/visuals/BehavioralGalaxy3D";
import { DevOrb3D } from "@/components/visuals/DevOrb3D";
import { GrowthVectorBeam3D } from "@/components/visuals/GrowthVectorBeam3D";
import { SkillRadarOrb3D } from "@/components/visuals/SkillRadarOrb3D";
import { getArchetype, getSkillMirror } from "@/lib/archetype";
import { mockBuildScore, mockCalendar, mockHistory, mockRepos, mockSubScores } from "@/lib/identityMock";
import { ShareCardModal } from "@/components/ShareCardModal";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw || "");
  const sp = searchParams ? await searchParams : {};
  const p = sp?.platform;
  const platform = typeof p === "string" ? p : Array.isArray(p) ? (p[0] ?? "") : "";

  const base = process.env.NEXTAUTH_URL || "http://localhost:3000";
  const image = `${base}/api/card/${encodeURIComponent(username)}?platform=${encodeURIComponent(platform || "default")}`;
  const url = `${base}/${encodeURIComponent(username)}${platform ? `?platform=${encodeURIComponent(platform)}` : ""}`;

  return {
    title: `@${username} — DevPulse`,
    description: "Public DevPulse identity snapshot.",
    openGraph: {
      title: `@${username} — DevPulse`,
      description: "Public DevPulse identity snapshot.",
      url,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: `@${username} — DevPulse`,
      description: "Public DevPulse identity snapshot.",
      images: [image],
    },
  };
}

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw || "");

  const session = await getServerSession(authOptions);
  const isOwner = session?.githubLogin?.toLowerCase() === username.toLowerCase();

  const latest: Snapshot | null = await readLatestSnapshot(username);
  const historyReal = latest ? await readSnapshotHistory(username, 10) : [];

  const sub = latest?.subScores ?? mockSubScores(username);
  const buildScore = latest?.buildScore ?? mockBuildScore(sub);
  const calendar = latest?.calendar?.recent ?? mockCalendar(username, 180);
  const history = historyReal.length
    ? historyReal.map((h) => ({ computedAt: new Date(h.computedAt), buildScore: h.buildScore, subScores: h.subScores }))
    : mockHistory(username, 10);
  const repos = latest?.repos?.length ? latest.repos : mockRepos(username, 42);

  const archetype = getArchetype(sub);
  const skillMirror = getSkillMirror(sub);

  const toAxis = (v: number) => Math.max(-1, Math.min(1, (v - 50) / 50));
  const beamPoints = history.map((h) => ({
    x: toAxis(h.subScores.velocity),
    y: toAxis(h.subScores.depth),
    z: toAxis(h.subScores.consistency),
  }));

  const tier = buildScore >= 850 ? "S" : buildScore >= 700 ? "A" : buildScore >= 500 ? "B" : "C";

  return (
    <div className="min-h-screen bg-black text-white selection:bg-white/20">
      <div className="pointer-events-none fixed inset-0 opacity-[0.18] [background-image:linear-gradient(rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:64px_64px]" />

      <main className="relative mx-auto w-full max-w-4xl px-6 py-14">
        <header className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-widest text-white/55">DEVPULSE</div>
            <h1 className="mt-2 truncate text-2xl font-semibold tracking-tight">@{username}</h1>
            <div className="mt-2 text-sm text-white/55">Behavioral identity snapshot (mock data for now).</div>
          </div>
          <div className="shrink-0 flex items-center gap-2">
            <ShareCardModal username={username} className="hidden sm:inline-flex" />
            <Link
              href="/"
              className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/75 hover:border-white/25 hover:bg-white/10 hover:text-white"
            >
              ← Home
            </Link>
            <a
              href={`https://github.com/${encodeURIComponent(username)}`}
              target="_blank"
              className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-zinc-100"
              rel="noreferrer"
            >
              GitHub →
            </a>
            {isOwner && <SignOutButton />}
          </div>
        </header>

        <div className="mt-4 sm:hidden">
          <ShareCardModal username={username} className="w-full justify-center" />
        </div>

        <section className="mt-10 grid gap-6">
          <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/[0.03] p-6">
            <div className="pointer-events-none absolute inset-0 opacity-[0.45]">
              <ActivityPulse days={calendar} className="h-full w-full" />
            </div>

            <div className="relative">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <div className="text-xs font-semibold tracking-widest text-white/55">BUILDSCORE</div>
                  <div className="mt-2 flex items-baseline gap-3">
                    <div className="text-5xl font-semibold tracking-tight">{buildScore}</div>
                    <div className="text-sm font-semibold text-white/70">/ 1000</div>
                  </div>
                </div>

                <div className="flex items-end gap-4">
                  <div className="hidden sm:flex items-center gap-3">
                    <div className="h-24 w-24 overflow-hidden rounded-2xl border border-white/10 bg-black/25">
                      <DevOrb3D
                        className="h-full w-full"
                        seed={username}
                        consistency01={clamp01(sub.consistency / 100)}
                        velocity01={clamp01(sub.velocity / 100)}
                        breadth01={clamp01(sub.breadth / 100)}
                        depth01={clamp01(sub.depth / 100)}
                        community01={clamp01(sub.community / 100)}
                      />
                    </div>
                    <div className="h-24 w-24 overflow-hidden rounded-2xl border border-white/10 bg-black/25">
                      <SkillRadarOrb3D className="h-full w-full" seed={username} subScores={sub} />
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <div className="text-xs font-semibold tracking-widest text-white/55">TIER</div>
                    <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-2xl font-semibold">
                      {tier}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-black/30 p-4">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">ARCHETYPE</div>
                  <div className="mt-2 text-lg font-semibold tracking-tight">{archetype.label}</div>
                  <div className="mt-1 text-sm leading-6 text-white/65">{archetype.blurb}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-4">
                  <div className="text-[11px] font-semibold tracking-widest text-white/55">{skillMirror.title}</div>
                  <div className="mt-2 text-sm leading-6 text-white/75">{skillMirror.message}</div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                {[
                  ["Consistency", sub.consistency],
                  ["Velocity", sub.velocity],
                  ["Breadth", sub.breadth],
                  ["Depth", sub.depth],
                  ["Community", sub.community],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-white/10 bg-black/30 p-3">
                    <div className="text-[11px] font-semibold tracking-widest text-white/55">{label}</div>
                    <div className="mt-1 text-xl font-semibold">{value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="text-xs font-semibold tracking-widest text-white/55">GROWTH VECTOR</div>
              <div className="text-xs text-white/45">X: velocity · Y: depth · Z: consistency</div>
            </div>
            <div className="mt-4 h-[170px] overflow-hidden rounded-2xl border border-white/10 bg-black/25">
              <GrowthVectorBeam3D className="h-full w-full" seed={username} points={beamPoints} />
            </div>
          </div>

          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="text-xs font-semibold tracking-widest text-white/55">BEHAVIORAL GALAXY</div>
              <div className="text-xs text-white/45">rotate · explore clusters</div>
            </div>
            <div className="mt-4 h-[320px] overflow-hidden rounded-2xl border border-white/10 bg-black/25">
              <BehavioralGalaxy3D className="h-full w-full" seed={username} repos={repos} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-white/55 sm:grid-cols-4">
              <div className="rounded-lg border border-white/10 bg-black/20 px-2 py-1">Frontend</div>
              <div className="rounded-lg border border-white/10 bg-black/20 px-2 py-1">Backend</div>
              <div className="rounded-lg border border-white/10 bg-black/20 px-2 py-1">Infra</div>
              <div className="rounded-lg border border-white/10 bg-black/20 px-2 py-1">ML/Data</div>
            </div>
          </div>
        </section>

        <footer className="mt-14 text-xs text-white/45">
          <div>DevPulse — Behavioral Identity Engine for Developers.</div>
        </footer>
      </main>
    </div>
  );
}

