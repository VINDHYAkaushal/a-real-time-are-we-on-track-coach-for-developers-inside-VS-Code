export type SubScores = {
  consistency: number;
  velocity: number;
  breadth: number;
  depth: number;
  community: number;
};

export type RepoNode = {
  name: string;
  url: string;
  description?: string | null;
  primaryLanguage?: string | null;
  stars?: number;
  forks?: number;
  score?: number;
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));
}

function hash(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mockSubScores(username: string): SubScores {
  const rand = mulberry32(hash(username));
  const base = 42 + rand() * 20;
  const spread = 18 + rand() * 18;
  const raw = {
    consistency: base + (rand() - 0.4) * spread,
    velocity: base + (rand() - 0.5) * spread,
    breadth: base + (rand() - 0.45) * spread,
    depth: base + (rand() - 0.35) * spread,
    community: base + (rand() - 0.55) * spread,
  };
  return {
    consistency: Math.round(clamp(raw.consistency, 0, 100)),
    velocity: Math.round(clamp(raw.velocity, 0, 100)),
    breadth: Math.round(clamp(raw.breadth, 0, 100)),
    depth: Math.round(clamp(raw.depth, 0, 100)),
    community: Math.round(clamp(raw.community, 0, 100)),
  };
}

export function mockBuildScore(sub: SubScores) {
  const score =
    (sub.consistency * 0.3 +
      sub.velocity * 0.25 +
      sub.breadth * 0.2 +
      sub.depth * 0.15 +
      sub.community * 0.1) *
    10;
  return Math.round(clamp(score, 0, 1000));
}

export function mockHistory(username: string, n = 10) {
  const rand = mulberry32(hash(username + "::history"));
  const now = Date.now();
  const subNow = mockSubScores(username);
  const base = mockBuildScore(subNow);
  const points = new Array(n).fill(0).map((_, i) => {
    const t = now - (n - 1 - i) * 1000 * 60 * 60 * 24 * 14;
    const drift = (i - (n - 1) / 2) * (6 + rand() * 3);
    const noise = (rand() - 0.5) * 18;
    const buildScore = Math.round(clamp(base + drift + noise, 240, 980));

    const sub: SubScores = {
      consistency: Math.round(clamp(subNow.consistency + (rand() - 0.5) * 10, 0, 100)),
      velocity: Math.round(clamp(subNow.velocity + (rand() - 0.5) * 10, 0, 100)),
      breadth: Math.round(clamp(subNow.breadth + (rand() - 0.5) * 10, 0, 100)),
      depth: Math.round(clamp(subNow.depth + (rand() - 0.5) * 10, 0, 100)),
      community: Math.round(clamp(subNow.community + (rand() - 0.5) * 10, 0, 100)),
    };

    return { computedAt: new Date(t), buildScore, subScores: sub };
  });
  return points;
}

export function mockCalendar(username: string, days = 180) {
  const rand = mulberry32(hash(username + "::calendar"));
  const now = new Date();
  const out: Array<{ date: string; count: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const w = d.getDay();
    const weekly = w === 0 || w === 6 ? 0.6 : 1.0;
    const streak = 0.4 + 0.6 * Math.sin((days - i) / 9);
    const count = Math.max(0, Math.round((rand() * 12 + rand() * 8 * streak) * weekly));
    out.push({ date: d.toISOString().slice(0, 10), count });
  }
  return out;
}

export function mockRepos(username: string, n = 42): RepoNode[] {
  const rand = mulberry32(hash(username + "::repos"));
  const langs = ["TypeScript", "JavaScript", "Python", "Go", "Rust", "Terraform", "HTML", "CSS"] as const;
  const baseUrl = `https://github.com/${encodeURIComponent(username)}`;

  return new Array(n).fill(0).map((_, i) => {
    const lang = langs[Math.floor(rand() * langs.length)] ?? "TypeScript";
    const stars = Math.round(rand() * rand() * 3800);
    const forks = Math.round(rand() * rand() * 420);
    const score = Math.round(clamp(420 + rand() * 520 + Math.log10(1 + stars) * 120, 0, 1000));
    const name = `repo-${String(i + 1).padStart(2, "0")}`;
    return {
      name,
      url: `${baseUrl}/${name}`,
      description: rand() > 0.25 ? "A high-signal artifact with compounding learning." : null,
      primaryLanguage: lang,
      stars,
      forks,
      score,
    };
  });
}

