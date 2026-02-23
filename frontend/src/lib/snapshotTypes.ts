export type * from "../../../backend/src/lib/snapshotTypes";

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
};

export type Snapshot = {
  computedAt: string;
  githubLogin: string;
  buildScore: number;
  subScores: SubScores;
  calendar: { recent: Array<{ date: string; count: number }> };
  repos: RepoNode[];
};

