import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { MOCK_CORE_SIGNALS } from "@/lib/signals/mockProposals";
import { SignalHubClient } from "./SignalHubClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import { readLatestSnapshot } from "@/lib/snapshotStore";
import { timeAgo } from "@/lib/timeAgo";
import { prisma } from "@/lib/db";
import type { SignalProposal } from "@/lib/signals/types";

export default async function SignalHubPage() {
  const session = await getServerSession(authOptions);
  const username = session?.githubLogin ?? undefined;
  const latest = username ? await readLatestSnapshot(username) : null;
  const syncLabel = latest?.dataFreshness ? `synced ${timeAgo(latest.dataFreshness)}` : latest ? "synced" : undefined;

  const viewer = username
    ? await prisma.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
        select: { id: true },
      })
    : null;

  const select = {
    id: true,
    name: true,
    category: true,
    status: true,
    description: true,
    problemStatement: true,
    version: true,
    researchBacked: true,
    createdAt: true,
    updatedAt: true,
    author: { select: { username: true } },
    ...(viewer?.id ? { upvotes: { where: { userId: viewer.id }, select: { id: true } } } : {}),
    _count: { select: { upvotes: true, comments: true } },
  } as const;

  const rows = await prisma.signalProposal.findMany({
    orderBy: { updatedAt: "desc" },
    take: 100,
    select,
  });

  const proposals: SignalProposal[] = rows.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category as any,
    status: (p.status === "UnderReview" ? "Under Review" : p.status) as any,
    author: p.author.username,
    upvotes: p._count.upvotes,
    comments: p._count.comments,
    viewerHasUpvoted: Array.isArray((p as any).upvotes) ? (p as any).upvotes.length > 0 : false,
    description: p.description,
    problemStatement: p.problemStatement,
    version: p.version,
    researchBacked: p.researchBacked,
    createdAt: p.createdAt.toISOString().slice(0, 10),
    lastUpdated: p.updatedAt.toISOString().slice(0, 10),
  }));

  return (
    <StickyProfileNavShell
      crumbs={[
        { label: "devpulse.io", href: "/" },
        ...(username ? [{ label: username, href: `/${encodeURIComponent(username)}` }] : []),
        { label: "signal hub" },
      ]}
      username={username}
      syncLabel={syncLabel}
      isOwner={!!username}
    >
      <SignalHubClient proposals={proposals} coreSignals={MOCK_CORE_SIGNALS} />
    </StickyProfileNavShell>
  );
}

