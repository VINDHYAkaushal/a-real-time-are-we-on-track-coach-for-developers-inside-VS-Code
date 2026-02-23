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
  private?: boolean;
  updatedAt?: string;
  isFork?: boolean;
  topics?: string[];
  hasTests?: boolean;
  hasCI?: boolean;
};

export type Snapshot = {
  computedAt: string;
  githubLogin: string;
  buildScore: number;
  subScores: SubScores;
  calendar: { recent: Array<{ date: string; count: number }> };
  repos: RepoNode[];
  commitTimingData?: CommitTimingData;
  forkRatio?: number;
  topLanguages?: Array<{ name: string; pct: number }>;
  dataFreshness?: string;
};

export type CommitTimingData = {
  hourDistribution: Record<number, number>;
  dayDistribution: Record<string, number>;
};
