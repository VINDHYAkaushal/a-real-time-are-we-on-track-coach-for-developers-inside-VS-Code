"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Calendar,
  Flame,
  GitPullRequest,
  MessageSquare,
  Target,
  Users,
} from "lucide-react";

type SubScores = {
  consistency: number;
  velocity: number;
  breadth: number;
  depth: number;
  community: number;
};

type Metrics = {
  recentTotalContributions?: number;
  recentActiveDays?: number;
  recentLongestStreak?: number;
  recentPRs?: number;
  recentReviews?: number;
  yearTotalContributions?: number;
  followers?: number;
};

type Language = { name: string; size: number; pct: number };

type Artifact = { primaryLanguage: string | null };

type Trajectory = {
  primary: string;
  alternates: [string, string, string];
  confidence: number;
  scoresByTrajectory: Record<string, number>;
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));
}

const PIE_COLORS = [
  "#60a5fa", // blue
  "#34d399", // green
  "#fbbf24", // amber
  "#f87171", // red
  "#a78bfa", // violet
  "#22d3ee", // cyan
];

const TRAJ_COLORS = {
  primary: "#3b82f6",
  alternate: "rgba(255,255,255,0.35)",
};

function normalizeLanguages(params: {
  languages: Language[] | null | undefined;
  artifacts: Artifact[] | null | undefined;
}): Language[] {
  const languages = Array.isArray(params.languages) ? params.languages : [];
  if (languages.length) return languages;

  const artifacts = Array.isArray(params.artifacts) ? params.artifacts : [];
  const counts = new Map<string, number>();
  for (const a of artifacts) {
    const lang = typeof a.primaryLanguage === "string" ? a.primaryLanguage.trim() : "";
    if (!lang) continue;
    counts.set(lang, (counts.get(lang) ?? 0) + 1);
  }
  const total = Array.from(counts.values()).reduce((acc, v) => acc + v, 0);
  if (!total) {
    // Last-resort fallback: still render a chart to avoid an empty panel when GitHub language
    // metadata is unavailable for the profile/snapshot.
    return [{ name: "Unknown", size: 1, pct: 100 }];
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, size: count, pct: (count / total) * 100 }))
    .sort((a, b) => b.size - a.size);
}

export function BuilderCharts(props: {
  subScores: SubScores;
  metrics: Metrics;
  languages: Language[];
  artifacts?: Artifact[];
  trajectory: Trajectory;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const sub = props.subScores;
  const metrics = props.metrics ?? {};
  const languages = normalizeLanguages({ languages: props.languages, artifacts: props.artifacts });
  const trajectory = props.trajectory;

  const radarData = [
    { subject: "Consistency", value: clamp(sub.consistency, 0, 100), weight: 30 },
    { subject: "Velocity", value: clamp(sub.velocity, 0, 100), weight: 25 },
    { subject: "Breadth", value: clamp(sub.breadth, 0, 100), weight: 20 },
    { subject: "Depth", value: clamp(sub.depth, 0, 100), weight: 15 },
    { subject: "Community", value: clamp(sub.community, 0, 100), weight: 10 },
  ];

  const trajectoryRows = Object.entries(trajectory.scoresByTrajectory ?? {})
    .map(([name, score]) => ({
      name,
      score: Math.round(clamp(score, 0, 1) * 100),
      isPrimary: name === trajectory.primary,
    }))
    .sort((a, b) => b.score - a.score);

  const langPie = languages
    .slice(0, 6)
    .map((l) => ({ name: l.name, value: clamp(l.pct, 0, 100), size: l.size }));

  const metricCards = [
    {
      label: "Total contributions (90d)",
      value: metrics.recentTotalContributions ?? 0,
      icon: Activity,
      iconClass: "text-blue-400",
    },
    {
      label: "Active days (90d)",
      value: metrics.recentActiveDays ?? 0,
      icon: Calendar,
      iconClass: "text-green-400",
    },
    {
      label: "Longest streak (90d)",
      value: `${metrics.recentLongestStreak ?? 0}d`,
      icon: Flame,
      iconClass: "text-amber-400",
    },
    {
      label: "PRs (90d)",
      value: metrics.recentPRs ?? 0,
      icon: GitPullRequest,
      iconClass: "text-purple-400",
    },
    {
      label: "Reviews (90d)",
      value: metrics.recentReviews ?? 0,
      icon: MessageSquare,
      iconClass: "text-cyan-400",
    },
    {
      label: "Followers",
      value: metrics.followers ?? 0,
      icon: Users,
      iconClass: "text-pink-400",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
        <div className="flex items-center gap-2">
          <Target className="h-5 w-5 text-white/60" />
          <div className="text-xs font-semibold tracking-widest text-white/55">CAREER TRAJECTORY</div>
        </div>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white">{trajectory.primary}</div>
            <div className="mt-1 text-xs text-white/55">
              Alternates: {trajectory.alternates.filter(Boolean).join(" · ")}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-[11px] font-semibold tracking-widest text-white/55">CONFIDENCE</div>
            <div className="mt-1 text-lg font-semibold text-white">
              {Math.round(clamp(trajectory.confidence, 0, 1) * 100)}%
            </div>
          </div>
        </div>

        <div className="mt-5 h-[260px] w-full">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={trajectoryRows} layout="vertical" margin={{ left: 12, right: 12, top: 6, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.10)" />
                <XAxis type="number" domain={[0, 100]} stroke="rgba(255,255,255,0.35)" />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  stroke="rgba(255,255,255,0.35)"
                  tick={{ fill: "rgba(255,255,255,0.70)", fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(0,0,0,0.95)",
                    border: "1px solid rgba(255,255,255,0.15)",
                    borderRadius: "12px",
                    color: "white",
                  }}
                  formatter={(value: number | string | undefined) => {
                    const n = typeof value === "number" ? value : Number(value ?? 0);
                    return [`${n}%`, "Match"];
                  }}
                />
                <Bar dataKey="score" radius={[0, 6, 6, 0]}>
                  {trajectoryRows.map((row, i) => (
                    <Cell key={i} fill={row.isPrimary ? TRAJ_COLORS.primary : TRAJ_COLORS.alternate} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full w-full rounded-xl border border-white/10 bg-black/20" />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
          <div className="text-xs font-semibold tracking-widest text-white/55">SUB-SCORE RADAR</div>
          <div className="mt-4 h-[300px] w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(255,255,255,0.12)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: "rgba(255,255,255,0.70)", fontSize: 12 }} />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 100]}
                    tick={{ fill: "rgba(255,255,255,0.40)", fontSize: 10 }}
                  />
                  <Radar
                    name="Score"
                    dataKey="value"
                    stroke="#60a5fa"
                    fill="#60a5fa"
                    fillOpacity={0.25}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full rounded-xl border border-white/10 bg-black/20" />
            )}
          </div>

          <div className="mt-4 space-y-2 text-sm">
            {radarData.map((d) => (
              <div key={d.subject} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-white/70">{d.subject}</span>
                  <span className="text-xs text-white/35">({d.weight}%)</span>
                </div>
                <span className="font-mono font-semibold text-white/80">{d.value}/100</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
          <div className="text-xs font-semibold tracking-widest text-white/55">LANGUAGE DISTRIBUTION</div>
          <div className="mt-4 h-[300px] w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie data={langPie} dataKey="value" nameKey="name" outerRadius={95} stroke="transparent">
                    {langPie.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(0,0,0,0.95)",
                      border: "1px solid rgba(255,255,255,0.15)",
                      borderRadius: "12px",
                      color: "white",
                    }}
                    formatter={(value: number | string | undefined) => {
                      const n = typeof value === "number" ? value : Number(value ?? 0);
                      return [`${n.toFixed(1)}%`, "Language"];
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full rounded-xl border border-white/10 bg-black/20" />
            )}
          </div>

          <div className="mt-4 space-y-2 text-sm">
            {langPie.map((l, i) => (
              <div key={l.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                  />
                  <span className="text-white/70">{l.name}</span>
                </div>
                <span className="font-mono font-semibold text-white/80">{l.value.toFixed(1)}%</span>
              </div>
            ))}
            {!langPie.length ? <div className="text-sm text-white/60">No language data yet.</div> : null}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
        <div className="text-xs font-semibold tracking-widest text-white/55">KEY METRICS</div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
          {metricCards.map((m) => (
            <div key={m.label} className="rounded-xl border border-white/10 bg-black/30 p-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold tracking-widest text-white/55">
                <m.icon className={["h-4 w-4", m.iconClass].join(" ")} />
                <span>{m.label}</span>
              </div>
              <div className="mt-2 text-2xl font-semibold text-white">{m.value}</div>
            </div>
          ))}
        </div>
        {typeof metrics.yearTotalContributions === "number" ? (
          <div className="mt-4 text-sm text-white/60">Year total contributions: {metrics.yearTotalContributions}</div>
        ) : null}
      </div>
    </div>
  );
}

