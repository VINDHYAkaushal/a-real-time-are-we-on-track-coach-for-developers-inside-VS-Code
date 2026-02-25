import { getServerSession } from "next-auth/next";
import Link from "next/link";

import { authOptions } from "@/auth";
import { CursorGlow } from "@/components/cursor-glow";
import { DashboardRedesignClient } from "@/components/dashboard-redesign/DashboardRedesignClient";
import { StickyProfileNavShell } from "@/components/shells/StickyProfileNavShell";
import { ExtensionConnectClient } from "./ExtensionConnectClient";
import { LeverageChartClient } from "./LeverageChartClient";
import { TelemetryFeedClient } from "./TelemetryFeedClient";
import { readLatestSnapshot } from "@/lib/snapshotStore";
import { timeAgo } from "@/lib/timeAgo";

export const runtime = "nodejs";

export default async function ExtensionPage() {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const latest = login ? await readLatestSnapshot(login) : null;
  const syncLabel = latest?.dataFreshness ? `synced ${timeAgo(latest.dataFreshness)}` : latest ? "synced" : undefined;

  if (!login) {
    return (
      <StickyProfileNavShell
        crumbs={[
          { label: "devpulse.io", href: "/" },
          { label: "extension" },
        ]}
      >
        <CursorGlow />
        <div className="mx-auto max-w-3xl pb-20">
            <div className="rounded-2xl border border-border/50 bg-card/40 p-6">
              <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
                Prompt Leverage
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight">Connect the extension</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Sign in with GitHub to mint a telemetry token for the VS Code/Cursor extension.
              </p>

              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  href="/api/auth/signin?callbackUrl=%2Fextension"
                  className="inline-flex items-center justify-center rounded-xl border border-primary/60 bg-primary/10 px-5 py-2.5 font-mono text-xs text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  Connect GitHub
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center justify-center rounded-xl border border-border/50 bg-card/40 px-5 py-2.5 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  back to home
                </Link>
              </div>

              <div className="mt-6 rounded-xl border border-border/50 bg-background/30 p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                  How it works
                </div>
                <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
                  <li>1) Sign in</li>
                  <li>2) Generate a token</li>
                  <li>
                    3) Paste it in Cursor:{" "}
                    <span className="font-mono text-foreground/80">Prompt Leverage: Set Telemetry Token</span>
                  </li>
                </ol>
              </div>
            </div>
          </div>
      </StickyProfileNavShell>
    );
  }

  return (
    <StickyProfileNavShell
      crumbs={[
        { label: "devpulse.io", href: "/" },
        { label: login, href: `/${encodeURIComponent(login)}` },
        { label: "extension" },
      ]}
      username={login}
      syncLabel={syncLabel}
      isOwner={true}
    >
      <CursorGlow />
      <div className="mx-auto max-w-3xl pb-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-xs text-muted-foreground">
              signed in as{" "}
              <Link href={`/${encodeURIComponent(login)}`} className="text-primary hover:underline">
                @{login}
              </Link>
            </div>
            <Link
              href={`/${encodeURIComponent(login)}`}
              className="inline-flex rounded-xl border border-border/50 bg-card/40 px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              back to profile
            </Link>
          </div>

          <div className="rounded-2xl border border-border/50 bg-card/40 p-6">
            <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              Prompt Leverage
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight">Connect the extension</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Generate a telemetry token and paste it into the extension via{" "}
              <code className="font-mono text-foreground/80">Prompt Leverage: Set Telemetry Token</code>.
            </p>
            <div className="mt-6">
              <ExtensionConnectClient />
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border/50 bg-background/30 p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                  Next step
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  In Cursor, open Command Palette and run{" "}
                  <span className="font-mono text-foreground/80">Prompt Leverage: Set Telemetry Token</span>.
                </p>
              </div>
              <div className="rounded-xl border border-border/50 bg-background/30 p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                  Privacy
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  This MVP is telemetry-only (diagnostics + churn + file activity + task completions). No code contents are uploaded.
                </p>
              </div>
            </div>
          </div>

          <LeverageChartClient />
          <TelemetryFeedClient />
        </div>
        <div className="mx-auto max-w-7xl pb-20">
          <div className="mt-6">
            <DashboardRedesignClient />
          </div>
        </div>
    </StickyProfileNavShell>
  );
}

