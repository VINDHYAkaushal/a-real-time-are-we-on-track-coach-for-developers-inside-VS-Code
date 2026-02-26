import Link from "next/link";
import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { readLatestSnapshot, readAIAnalysis } from "@/lib/snapshotStore";
import type { RepoNode } from "@/lib/snapshotTypes";
import { authOptions } from "@/auth";
import { getArchetype, getSkillMirror } from "@/lib/archetype";
import { mockBuildScore, mockCalendar, mockRepos, mockSubScores } from "@/lib/identityMock";
import { computeCognitiveInfraSignalsForLogin } from "@/lib/cognitiveInfra";
import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { CognitiveInfraChartsClient } from "@/components/cognitive/CognitiveInfraChartsClient";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw || "");

  const [snapshot, aiAnalysis] = await Promise.all([
    readLatestSnapshot(username),
    readAIAnalysis(username),
  ]);

  const buildScore = snapshot?.buildScore ?? 0;
  const description = aiAnalysis?.summary
    ? aiAnalysis.summary.slice(0, 200)
    : `DevPulse BuildScore: ${buildScore}/1000. AI-analyzed developer identity from real GitHub activity.`;

  const title = `@${username} — DevPulse`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      url: `/${username}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

function timeAgo(isoDate: string): string {
  const ms = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function getInitials(name: string): string {
  return name
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

const SCORE_BAR_COLORS: Record<string, string> = {
  CONSISTENCY: "bg-emerald-400",
  VELOCITY: "bg-blue-400",
  DEPTH: "bg-indigo-400",
  BREADTH: "bg-purple-400",
  COMMUNITY: "bg-pink-400",
};

const SCORE_DOT_COLORS: Record<string, string> = {
  CONSISTENCY: "bg-emerald-400",
  VELOCITY: "bg-blue-400",
  DEPTH: "bg-indigo-400",
  BREADTH: "bg-purple-400",
  COMMUNITY: "bg-pink-400",
};

function ContributionHeatmap({ days }: { days: Array<{ date: string; count: number }> }) {
  // Organize into weeks (columns) x 7 days (rows)
  const data = days.slice(-182); // ~26 weeks
  const weeks: Array<Array<{ date: string; count: number }>> = [];
  let week: Array<{ date: string; count: number }> = [];

  // Pad start to align with correct day-of-week
  if (data.length > 0) {
    const firstDay = new Date(data[0].date).getDay();
    for (let i = 0; i < firstDay; i++) {
      week.push({ date: "", count: -1 });
    }
  }

  for (const d of data) {
    week.push(d);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) weeks.push(week);

  const maxCount = Math.max(1, ...data.map((d) => d.count));

  function cellColor(count: number): string {
    if (count < 0) return "bg-transparent";
    if (count === 0) return "bg-emerald-900/30";
    const intensity = count / maxCount;
    if (intensity < 0.25) return "bg-emerald-800/60";
    if (intensity < 0.5) return "bg-emerald-600/70";
    if (intensity < 0.75) return "bg-emerald-500/80";
    return "bg-emerald-400";
  }

  // Get month labels
  const monthLabels: Array<{ label: string; col: number }> = [];
  let lastMonth = -1;
  for (let w = 0; w < weeks.length; w++) {
    for (const d of weeks[w]) {
      if (!d.date) continue;
      const month = new Date(d.date).getMonth();
      if (month !== lastMonth) {
        monthLabels.push({ label: new Date(d.date).toLocaleString("en", { month: "short" }).charAt(0).toUpperCase(), col: w });
        lastMonth = month;
      }
      break;
    }
  }

  return (
    <div className="overflow-x-auto">
      {/* Month labels */}
      <div className="mb-1.5 flex" style={{ paddingLeft: 0 }}>
        {monthLabels.map((m, i) => {
          const nextCol = monthLabels[i + 1]?.col ?? weeks.length;
          const span = nextCol - m.col;
          return (
            <div
              key={`${m.label}-${m.col}`}
              className="font-mono text-[10px] text-muted-foreground"
              style={{ width: `${span * 14}px`, flexShrink: 0 }}
            >
              {m.label}
            </div>
          );
        })}
      </div>

      {/* Grid */}
      <div className="flex gap-[2px]">
        {weeks.map((w, wi) => (
          <div key={wi} className="flex flex-col gap-[2px]">
            {w.map((d, di) => (
              <div
                key={`${wi}-${di}`}
                className={`h-[11px] w-[11px] rounded-[2px] ${cellColor(d.count)}`}
                title={d.date ? `${d.date}: ${d.count} contributions` : ""}
              />
            ))}
            {/* Pad remaining cells if week is incomplete */}
            {Array.from({ length: 7 - w.length }).map((_, pi) => (
              <div key={`pad-${pi}`} className="h-[11px] w-[11px]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function SkillRadar({ sub }: { sub: Record<string, number> }) {
  // Pentagon radar chart
  const labels = ["TypeScript", "OSS", "Systems", "ML/AI", "Backend", "Frontend"];
  const values = [
    sub.depth / 100,
    sub.community / 100,
    sub.velocity / 100,
    sub.breadth / 100,
    (sub.consistency + sub.depth) / 200,
    (sub.velocity + sub.breadth) / 200,
  ];

  const cx = 120;
  const cy = 120;
  const r = 80;
  const rings = 3;

  const angleStep = (2 * Math.PI) / labels.length;
  const startAngle = -Math.PI / 2;

  function polarToCart(angle: number, radius: number) {
    return { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
  }

  // Ring polygons
  const ringPaths = Array.from({ length: rings }, (_, ri) => {
    const ringR = (r * (ri + 1)) / rings;
    const points = labels.map((_, i) => {
      const p = polarToCart(startAngle + i * angleStep, ringR);
      return `${p.x},${p.y}`;
    });
    return points.join(" ");
  });

  // Data polygon
  const dataPoints = values.map((v, i) => {
    const p = polarToCart(startAngle + i * angleStep, r * Math.max(0.05, v));
    return `${p.x},${p.y}`;
  });

  // Axis lines
  const axes = labels.map((_, i) => {
    const p = polarToCart(startAngle + i * angleStep, r);
    return { x2: p.x, y2: p.y };
  });

  // Label positions
  const labelPos = labels.map((label, i) => {
    const p = polarToCart(startAngle + i * angleStep, r + 18);
    return { label, x: p.x, y: p.y };
  });

  return (
    <svg viewBox="0 0 240 240" className="h-full w-full">
      {/* Ring outlines */}
      {ringPaths.map((points, i) => (
        <polygon key={i} points={points} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
      ))}
      {/* Axis lines */}
      {axes.map((a, i) => (
        <line key={i} x1={cx} y1={cy} x2={a.x2} y2={a.y2} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
      ))}
      {/* Data shape */}
      <polygon points={dataPoints.join(" ")} fill="rgba(52,211,153,0.15)" stroke="rgb(52,211,153)" strokeWidth="1.5" />
      {/* Data points */}
      {values.map((v, i) => {
        const p = polarToCart(startAngle + i * angleStep, r * Math.max(0.05, v));
        return <circle key={i} cx={p.x} cy={p.y} r="3" fill="rgb(52,211,153)" />;
      })}
      {/* Labels */}
      {labelPos.map((l) => (
        <text key={l.label} x={l.x} y={l.y} textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground font-mono text-[10px]">
          {l.label}
        </text>
      ))}
    </svg>
  );
}

function RepoCard({ repo }: { repo: RepoNode }) {
  const tags: string[] = [];
  if (repo.primaryLanguage) tags.push(repo.primaryLanguage);
  if (repo.topics?.length) {
    for (const t of repo.topics.slice(0, 2)) {
      if (!tags.includes(t)) tags.push(t);
    }
  }
  if (repo.isFork) tags.push("Fork");

  return (
    <a
      href={repo.url}
      target="_blank"
      rel="noreferrer"
      className="group flex flex-col justify-between rounded-xl border border-border/50 bg-card/40 p-5 transition-all hover:border-primary/30 hover:bg-card/60"
    >
      <div>
        {repo.hasCI && (
          <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-400/70">
            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {repo.primaryLanguage ?? "Project"}
            {repo.hasTests && " · tested"}
          </div>
        )}
        <div className="font-mono text-base font-bold tracking-tight text-foreground group-hover:text-primary transition-colors">
          {repo.name}
        </div>
        {repo.description && (
          <div className="mt-2 text-sm leading-relaxed text-muted-foreground line-clamp-3">
            {repo.description}
          </div>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {tags.slice(0, 3).map((t) => (
            <span key={t} className="rounded border border-border/50 bg-secondary/50 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              {t}
            </span>
          ))}
        </div>
        {(repo.stars ?? 0) > 0 && (
          <span className="font-mono text-xs text-amber-400/80">
            &#9733; {repo.stars!.toLocaleString()}
          </span>
        )}
      </div>
    </a>
  );
}

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw || "");

  const session = await getServerSession(authOptions);
  const isOwner = session?.githubLogin?.toLowerCase() === username.toLowerCase();

  const [latest, aiAnalysis] = await Promise.all([
    readLatestSnapshot(username),
    readAIAnalysis(username),
  ]);

  const sub = latest?.subScores ?? mockSubScores(username);
  const buildScore = latest?.buildScore ?? mockBuildScore(sub);
  const calendar = latest?.calendar?.recent ?? mockCalendar(username, 180);
  const repos = latest?.repos?.length ? latest.repos : mockRepos(username, 42);

  const archetype = getArchetype(sub);
  const skillMirror = getSkillMirror(sub);

  const totalCommits = calendar.reduce((acc, d) => acc + d.count, 0);
  // Compute streak from calendar
  let longestStreak = 0;
  let currentStreak = 0;
  for (const day of calendar) {
    if (day.count > 0) {
      currentStreak++;
      if (currentStreak > longestStreak) longestStreak = currentStreak;
    } else {
      currentStreak = 0;
    }
  }

  const topRepos = [...repos].sort((a, b) => (b.score ?? b.stars ?? 0) - (a.score ?? a.stars ?? 0)).slice(0, 3);
  const projectCount = repos.length;

  // Language data from snapshot or derive from repos
  const topLanguages = latest?.topLanguages ??
    (() => {
      const counts: Record<string, number> = {};
      for (const r of repos) {
        if (r.primaryLanguage) counts[r.primaryLanguage] = (counts[r.primaryLanguage] ?? 0) + 1;
      }
      const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
      return Object.entries(counts)
        .map(([name, c]) => ({ name, pct: Math.round((c / total) * 100) }))
        .sort((a, b) => b.pct - a.pct)
        .slice(0, 5);
    })();

  const LANG_COLORS: Record<string, string> = {
    TypeScript: "bg-blue-400",
    JavaScript: "bg-yellow-400",
    Python: "bg-emerald-400",
    Rust: "bg-orange-400",
    Go: "bg-cyan-400",
    Java: "bg-red-400",
    "C++": "bg-purple-400",
    C: "bg-indigo-400",
    Ruby: "bg-red-500",
    Swift: "bg-orange-500",
    Kotlin: "bg-violet-400",
    Dart: "bg-sky-400",
    PHP: "bg-violet-500",
    HTML: "bg-orange-500",
    CSS: "bg-blue-500",
    SQL: "bg-rose-400",
    Shell: "bg-lime-400",
    Terraform: "bg-purple-500",
  };

  const syncLabel = latest?.dataFreshness ? `synced ${timeAgo(latest.dataFreshness)}` : latest ? "synced" : "not synced";
  const initials = getInitials(username);

  const subScoreEntries: Array<[string, number]> = [
    ["CONSISTENCY", sub.consistency],
    ["VELOCITY", sub.velocity],
    ["DEPTH", sub.depth],
    ["BREADTH", sub.breadth],
    ["COMMUNITY", sub.community],
  ];

  // Server-rendered filtering (no new metrics, just reorganizing existing visuals).
  const sp = (await searchParams) ?? {};
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const section = (typeof sp.section === "string" ? sp.section : "all").toLowerCase();
  const activeSection = section === "output" || section === "hygiene" || section === "cognitive" ? section : "all";
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);

  function matches(terms: string[]) {
    if (!tokens.length) return true;
    return tokens.every((tok) => terms.some((t) => t.includes(tok)));
  }

  const fixedAITerms = ["ai", "analysis", "strength", "strengths", "work", "style", "summary"];
  const fixedOutputTerms = [
    "output",
    "build",
    "buildscore",
    "score",
    "commit",
    "commits",
    "streak",
    "activity",
    "heatmap",
    "language",
    "languages",
    "skill",
    "fingerprint",
    "radar",
  ];
  const fixedHygieneTerms = ["hygiene", "process", "artifact", "artifacts", "repo", "repos", "ci", "tested", "tests", "fork", "stars"];
  const fixedCognitiveTerms = ["cognitive", "infrastructure", "infra", "extension", "telemetry", "leverage", "loop", "looping", "drift", "convergence"];

  const dynamicOutputTerms = [
    ...fixedOutputTerms,
    ...topLanguages.map((l) => l.name.toLowerCase()),
  ];
  const dynamicHygieneTerms = [
    ...fixedHygieneTerms,
    ...topRepos.map((r) => r.name.toLowerCase()),
  ];

  const showAI = activeSection === "all" && matches(fixedAITerms);
  const showOutput =
    (activeSection === "all" || activeSection === "output") &&
    matches(dynamicOutputTerms);
  const showHygiene =
    (activeSection === "all" || activeSection === "hygiene") &&
    matches(dynamicHygieneTerms);
  const showCognitive =
    (activeSection === "all" || activeSection === "cognitive") &&
    matches(fixedCognitiveTerms);

  const showAny = showAI || showOutput || showHygiene || showCognitive;

  // When searching within a section, hide non-matching sub-panels (still no new metrics).
  const showOutputActivity = showOutput && matches(["build activity", "activity", "heatmap", "commit", "commits", "streak", "actions"]);
  const showOutputSkill = showOutput && matches(["skill", "fingerprint", "radar"]);
  const showOutputLanguages =
    showOutput &&
    matches(["language", "languages", ...topLanguages.map((l) => l.name.toLowerCase())]);

  const cognitiveInfra =
    isOwner && showCognitive && session?.githubLogin
      ? await computeCognitiveInfraSignalsForLogin({ login: session.githubLogin, limitEvents: 10_000 })
      : null;

  function pillClass(active: boolean) {
    return [
      "rounded-full border px-3 py-1 font-mono text-[11px] transition-colors",
      active ? "border-primary/40 bg-primary/10 text-primary" : "border-border/50 bg-card/30 text-muted-foreground hover:border-primary/30 hover:text-primary",
    ].join(" ");
  }

  return (
    <StickyProfileNavShell
      crumbs={[
        { label: "devpulse.io", href: "/" },
        { label: username },
      ]}
      username={username}
      syncLabel={syncLabel}
      isOwner={isOwner}
      buildScore={buildScore}
      archetype={archetype.label}
    >
      <div className="flex flex-col gap-8 lg:flex-row">

          {/* ─── LEFT SIDEBAR ─── */}
          <aside className="w-full shrink-0 lg:w-[340px]">
            <div className="lg:sticky lg:top-20 space-y-8">

              {/* Avatar + identity */}
              <div>
                <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full border-2 border-emerald-400/60 bg-emerald-400/10 text-2xl font-bold text-emerald-400">
                  {initials}
                </div>
                <h1 className="text-2xl font-bold tracking-tight">{username}</h1>
                <div className="mt-1 text-sm text-muted-foreground">@{username}</div>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground italic">
                  {aiAnalysis?.summary
                    ? aiAnalysis.summary.split(".").slice(0, 2).join(".") + "."
                    : archetype.blurb}
                </p>
              </div>

              {/* BuildScore */}
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
                  BuildScore&trade;
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-6xl font-black tracking-tighter text-emerald-400" style={{ fontFamily: "var(--font-mono)" }}>
                    {buildScore}
                  </span>
                  <span className="text-lg text-muted-foreground/50">/ 1000</span>
                </div>
                <div className="mt-2 inline-block rounded border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.15em] text-emerald-400">
                  {archetype.label}
                </div>
              </div>

              {/* Sub-score bars */}
              <div className="space-y-3">
                {subScoreEntries.map(([label, value]) => (
                  <div key={label}>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</span>
                      <span className="text-xs font-semibold">{value}</span>
                    </div>
                    <div className="mt-1 h-1 w-full rounded-full bg-secondary">
                      <div
                        className={`h-1 rounded-full ${SCORE_BAR_COLORS[label] ?? "bg-primary"} transition-all duration-700`}
                        style={{ width: `${value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick stats grid */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-2xl font-bold text-emerald-400">{totalCommits.toLocaleString()}</div>
                  <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Commits</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-emerald-400">{longestStreak}</div>
                  <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Day Streak</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-emerald-400">{projectCount}</div>
                  <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Projects</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-emerald-400">{topLanguages.length}</div>
                  <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Languages</div>
                </div>
              </div>
            </div>
          </aside>

          {/* ─── MAIN CONTENT ─── */}
          <main className="min-w-0 flex-1 space-y-6">

            {/* Filters + search (reorg only; no new metrics) */}
            <section className="rounded-xl border border-border/50 bg-card/40 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`?section=all${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={pillClass(activeSection === "all")}>
                    all
                  </Link>
                  <Link href={`?section=output${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={pillClass(activeSection === "output")}>
                    output
                  </Link>
                  <Link href={`?section=hygiene${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={pillClass(activeSection === "hygiene")}>
                    process hygiene
                  </Link>
                  <Link href={`?section=cognitive${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={pillClass(activeSection === "cognitive")}>
                    cognitive infra
                  </Link>
                </div>
                <form method="GET" className="flex items-center gap-2">
                  <input type="hidden" name="section" value={activeSection} />
                  <input
                    name="q"
                    defaultValue={q}
                    placeholder="Search sections (commits, streak, languages, ci, tested…)"
                    className="w-full rounded-xl border border-border/60 bg-background/40 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 sm:w-[360px]"
                  />
                  <button
                    type="submit"
                    className="inline-flex rounded-xl border border-border/50 bg-card/40 px-3 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    search
                  </button>
                </form>
              </div>
            </section>

            {!showAny ? (
              <section className="rounded-xl border border-border/50 bg-card/30 p-6">
                <div className="text-sm text-muted-foreground">
                  No matches for <span className="font-mono text-foreground">{q ? JSON.stringify(q) : "your search"}</span>.
                </div>
              </section>
            ) : null}

            {/* AI Analysis — the hook (kept as-is; not a new metric) */}
            {showAI ? (
              aiAnalysis ? (
                <section className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.03] p-6">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="h-px w-6 bg-emerald-400/30" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-emerald-400/70">AI Analysis</span>
                  </div>
                  <p className="text-[15px] leading-relaxed text-foreground/90">
                    {aiAnalysis.summary}
                  </p>
                  {aiAnalysis.strengths.length > 0 && (
                    <div className="mt-5 space-y-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Key Strengths</div>
                      {aiAnalysis.strengths.map((s, i) => (
                        <div key={i} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                          <span>{s}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {aiAnalysis.workStyle && (
                    <div className="mt-5 border-t border-border/30 pt-4">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Work Style</div>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground italic">{aiAnalysis.workStyle}</p>
                    </div>
                  )}
                </section>
              ) : (
                <section className="rounded-xl border border-border/30 bg-card/20 p-6">
                  <div className="mb-3 flex items-center gap-3">
                    <div className="h-px w-6 bg-border/50" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">AI Analysis</span>
                  </div>
                  <p className="text-sm text-muted-foreground/60 italic">
                    {isOwner
                      ? "Hit \"refresh\" to generate your AI-powered engineering character analysis."
                      : "AI analysis has not been generated yet."}
                  </p>
                </section>
              )
            ) : null}

            {/* Output metrics (existing visuals only) */}
            {showOutput ? (
              <section className="rounded-xl border border-border/50 bg-card/40 p-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="h-px w-6 bg-border/50" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">Output metrics</span>
                </div>

                {/* Build Activity heatmap */}
                {showOutputActivity ? (
                  <div className="rounded-xl border border-border/40 bg-background/20 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-bold tracking-tight">Build Activity</h2>
                      <p className="mt-1 text-xs text-muted-foreground">Cross-platform commits, solves & builds — last 6 months</p>
                    </div>
                    <div className="flex gap-6 text-right">
                      <div>
                        <div className="text-2xl font-bold text-foreground">{longestStreak}</div>
                        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Day Streak</div>
                      </div>
                      <div>
                        <div className="text-2xl font-bold text-foreground">{totalCommits.toLocaleString()}</div>
                        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Total Actions</div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-5">
                    <ContributionHeatmap days={calendar} />
                  </div>
                  </div>
                ) : null}

                {/* Skill Fingerprint + Languages row */}
                <div className="mt-6 grid gap-6 md:grid-cols-2">
                  {/* Skill Fingerprint */}
                  {showOutputSkill ? (
                    <section className="rounded-xl border border-border/40 bg-background/20 p-5">
                    <h2 className="text-lg font-bold tracking-tight">Skill Fingerprint</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Unique to you — based on verified usage</p>
                    <div className="mt-4 flex items-center justify-center">
                      <div className="h-52 w-52">
                        <SkillRadar sub={sub} />
                      </div>
                    </div>
                    </section>
                  ) : null}

                  {/* Languages */}
                  {showOutputLanguages ? (
                    <section className="rounded-xl border border-border/40 bg-background/20 p-5">
                    <h2 className="text-lg font-bold tracking-tight">Languages</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Verified by commit analysis — not self-reported</p>
                    <div className="mt-5 space-y-4">
                      {topLanguages.map((lang) => (
                        <div key={lang.name}>
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold">{lang.name}</span>
                            <span className="text-xs text-muted-foreground">{lang.pct}%</span>
                          </div>
                          <div className="mt-1 h-0.5 w-full rounded-full bg-secondary">
                            <div
                              className={`h-0.5 rounded-full ${LANG_COLORS[lang.name] ?? "bg-primary"} transition-all duration-700`}
                              style={{ width: `${lang.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    </section>
                  ) : null}
                </div>
              </section>
            ) : null}

            {/* Cognitive infra (placeholder until telemetry visuals land on profile) */}
            {showCognitive ? (
              <section className="rounded-xl border border-border/50 bg-card/40 p-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="h-px w-6 bg-border/50" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">Cognitive infrastructure</span>
                </div>
                {!isOwner ? (
                  <div className="rounded-xl border border-border/40 bg-background/20 p-5">
                    <div className="text-sm text-muted-foreground">
                      Connect the Cursor extension to unlock cognitive signals (convergence, loop detection, drift).
                    </div>
                    <div className="mt-4">
                      <Link
                        href="/extension"
                        className="inline-flex rounded-xl border border-border/50 bg-card/40 px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        connect extension →
                      </Link>
                    </div>
                  </div>
                ) : cognitiveInfra ? (
                  <div className="rounded-xl border border-border/40 bg-background/20 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-sm text-muted-foreground">
                        Cognitive signals derived from your extension telemetry history.
                      </div>
                      <Link
                        href="/extension"
                        className="inline-flex rounded-xl border border-border/50 bg-card/40 px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        telemetry →
                      </Link>
                    </div>

                    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-xl border border-border/50 bg-card/30 p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Focus coherence</div>
                        <div className="mt-2 text-2xl font-bold text-foreground">
                          {cognitiveInfra.focus.coherence === null ? "—" : `${Math.round(cognitiveInfra.focus.coherence * 100)}%`}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {cognitiveInfra.focus.top_file ? `top file: ${cognitiveInfra.focus.top_file.split("/").slice(-1)[0]}` : "no file activity yet"}
                        </div>
                      </div>

                      <div className="rounded-xl border border-border/50 bg-card/30 p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Diffusion</div>
                        <div className="mt-2 text-2xl font-bold text-foreground">
                          {cognitiveInfra.switching.files_per_min === null ? "—" : `${cognitiveInfra.switching.files_per_min.toFixed(2)}`}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {cognitiveInfra.switching.unique_files} files / window
                        </div>
                      </div>

                      <div className="rounded-xl border border-border/50 bg-card/30 p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Edit burstiness</div>
                        <div className="mt-2 text-2xl font-bold text-foreground">
                          {cognitiveInfra.cadence.burstiness === null ? "—" : `${Math.round(cognitiveInfra.cadence.burstiness * 100)}%`}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {Math.round(cognitiveInfra.cadence.churn_total)} churn chars
                        </div>
                      </div>

                      <div className="rounded-xl border border-border/50 bg-card/30 p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Validation staleness</div>
                        <div className="mt-2 text-2xl font-bold text-foreground">
                          {cognitiveInfra.validation.minutes_since_ok === null ? "—" : `${Math.round(cognitiveInfra.validation.minutes_since_ok)}m`}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {Math.round(cognitiveInfra.validation.churn_since_ok)} churn chars since last green
                        </div>
                      </div>

                      <div className="rounded-xl border border-border/50 bg-card/30 p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Loop recurrence</div>
                        <div className="mt-2 text-2xl font-bold text-foreground">
                          {cognitiveInfra.loop.recurrence === null ? "—" : `${Math.round(cognitiveInfra.loop.recurrence * 100)}%`}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {cognitiveInfra.loop.total_region_edits ? `${cognitiveInfra.loop.total_region_edits} region edits` : "no region fingerprints yet"}
                        </div>
                      </div>

                      <div className="rounded-xl border border-border/50 bg-card/30 p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Prompt efficiency</div>
                        <div className="mt-2 text-2xl font-bold text-foreground">
                          {cognitiveInfra.prompt.churn_per_prompt === null ? "—" : `${Math.round(cognitiveInfra.prompt.churn_per_prompt)}`}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {cognitiveInfra.prompt.prompts} prompts · {cognitiveInfra.prompt.tokens_total === null ? "—" : `${Math.round(cognitiveInfra.prompt.tokens_total).toLocaleString()} tok`}
                        </div>
                      </div>
                    </div>

                    <CognitiveInfraChartsClient range="week" />
                  </div>
                ) : (
                  <div className="rounded-xl border border-border/40 bg-background/20 p-5">
                    <div className="text-sm text-muted-foreground">
                      No extension telemetry found yet.
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href="/extension"
                        className="inline-flex rounded-xl border border-border/50 bg-card/40 px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        open extension →
                      </Link>
                      <Link
                        href="/extension"
                        className="inline-flex rounded-xl border border-border/50 bg-card/40 px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        mint token →
                      </Link>
                    </div>
                  </div>
                )}
              </section>
            ) : null}

            {/* Process hygiene metrics (existing visuals only) */}
            {showHygiene ? (
              <section className="rounded-xl border border-border/50 bg-card/40 p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-px w-6 bg-border/50" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">Process hygiene metrics</span>
                  </div>
                  <Link
                    href={`https://github.com/${encodeURIComponent(username)}?tab=repositories`}
                    target="_blank"
                    className="text-xs text-muted-foreground hover:text-primary transition-colors"
                  >
                    View all &rarr;
                  </Link>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {topRepos.map((repo) => (
                    <RepoCard key={repo.name} repo={repo} />
                  ))}
                </div>
              </section>
            ) : null}

            {/* Skill Mirror (coaching) */}
            <section className="rounded-xl border border-border/50 bg-card/40 p-6">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-px flex-1 bg-border/50" style={{ width: 24 }} />
                <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">{skillMirror.title}</span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{skillMirror.message}</p>
            </section>
          </main>
        </div>

      {/* Footer */}
      <footer className="mt-16 border-t border-border/30 pt-6 pb-8 text-center">
        <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground/50">
          DevPulse — Behavioral Identity Engine for Developers
        </div>
      </footer>
    </StickyProfileNavShell>
  );
}
