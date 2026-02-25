import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";

import { authOptions } from "@/auth";
import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { isAdminSession } from "@/lib/admin";
import { AdminClient } from "./AdminClient";
import { readLatestSnapshot } from "@/lib/snapshotStore";
import { timeAgo } from "@/lib/timeAgo";

export const runtime = "nodejs";

export default async function AdminPage() {
  const session = await getServerSession(authOptions);
  const username = session?.githubLogin ?? undefined;
  const ok = await isAdminSession(session);
  if (!ok) notFound();

  const latest = username ? await readLatestSnapshot(username) : null;
  const syncLabel = latest?.dataFreshness ? `synced ${timeAgo(latest.dataFreshness)}` : latest ? "synced" : undefined;

  return (
    <StickyProfileNavShell
      crumbs={[
        { label: "devpulse.io", href: "/" },
        ...(username ? [{ label: username, href: `/${encodeURIComponent(username)}` }] : []),
        { label: "admin" },
      ]}
      username={username}
      syncLabel={syncLabel}
      isOwner={!!username}
    >
      <AdminClient />
    </StickyProfileNavShell>
  );
}

