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

  const rows = await prisma.signalProposal.findMany({
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { author: { select: { username: true } } },
  });

  const proposals: SignalProposal[] = rows.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category as any,
    status: (p.status === "UnderReview" ? "Under Review" : p.status) as any,
    author: p.author.username,
    upvotes: 0,
    comments: 0,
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

