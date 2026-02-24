import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { MOCK_CORE_SIGNALS, MOCK_PROPOSALS } from "@/lib/signals/mockProposals";
import { SignalHubClient } from "./SignalHubClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import { readLatestSnapshot } from "@/lib/snapshotStore";
import { timeAgo } from "@/lib/timeAgo";

export default async function SignalHubPage() {
  const session = await getServerSession(authOptions);
  const username = session?.githubLogin ?? undefined;
  const latest = username ? await readLatestSnapshot(username) : null;
  const syncLabel = latest?.dataFreshness ? `synced ${timeAgo(latest.dataFreshness)}` : latest ? "synced" : undefined;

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
      <SignalHubClient proposals={MOCK_PROPOSALS} coreSignals={MOCK_CORE_SIGNALS} />
    </StickyProfileNavShell>
  );
}

