export type SignalTier = 0 | 1 | 2 | 3 | 4;

export type SignalStatus =
  | "Draft"
  | "Under Review"
  | "Accepted"
  | "Rejected"
  | "Experimental";

export type SignalCategory =
  | "Architecture"
  | "Infrastructure"
  | "Collaboration"
  | "Documentation"
  | "Refactoring"
  | "Impact";

export interface AchievementSignal {
  id: string;
  title: string;
  currentTier: SignalTier;
  maxTier: SignalTier;
  tierName: string;
  evidence: string[];
  analysis: string;
  nextTierRequirement: string | null;
  rawData: Record<string, unknown> | null;
  points: number;
}

export interface SignalProposal {
  id: string;
  name: string;
  category: SignalCategory;
  status: SignalStatus;
  author: string;
  upvotes: number;
  comments: number;
  viewerHasUpvoted?: boolean;
  description: string;
  problemStatement: string;
  version: string;
  researchBacked: boolean;
  createdAt: string; // ISO date
  lastUpdated: string; // ISO date
}

