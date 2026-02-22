import { getServerSession } from "next-auth";
import type { Metadata } from "next";
import Link from "next/link";

import { authOptions } from "@/lib/auth";
import { SignInButton, SignOutButton } from "@/components/AuthControls";
import { SyncButton } from "@/components/SyncButton";
import { prisma } from "@/lib/prisma";
import { UserCard } from "@/components/UserCard";

export const dynamic = "force-dynamic";

function scoreTier(score: number): "S" | "A" | "B" | "C" {
  if (score >= 850) return "S";
  if (score >= 700) return "A";
  if (score >= 500) return "B";
  return "C";
}

export async function generateMetadata(props: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const searchParams = (await props.searchParams) ?? {};
  const uParam = typeof searchParams.u === "string" ? searchParams.u : undefined;
  if (!uParam) return {};

  const snap = await (async () => {
    try {
      return await prisma.snapshot.findFirst({
        where: { username: uParam },
        orderBy: { computedAt: "desc" },
      });
    } catch {
      return null;
    }
  })();
  if (!snap) return {};

  const metrics = snap.metrics as unknown as {
    profile?: { name?: string | null; login?: string };
  };
  const profile = metrics?.profile;
  const display = profile?.name ?? profile?.login ?? uParam;
  const tier = scoreTier(snap.buildScore);

  const title = `${display} — BuildScore ${snap.buildScore} (${tier})`;
  const description =
    "Verified builder card from GitHub telemetry: BuildScore, consistency, top artifacts, and language fingerprint.";
  const image = `/og/${encodeURIComponent(uParam)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      url: `/${encodeURIComponent(uParam)}`,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function Home(props: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const searchParams = (await props.searchParams) ?? {};
  const error = typeof searchParams.error === "string" ? searchParams.error : undefined;
  const uParam = typeof searchParams.u === "string" ? searchParams.u : undefined;
  const panelParam = typeof searchParams.panel === "string" ? searchParams.panel : undefined;
  const embed = searchParams.embed === "1" || searchParams.embed === "true";

  const redactDbError = (message: string) =>
    message.replace(/postgres(?:ql)?:\/\/[^\s)]+/gi, "<redacted:database_url>");

  const session = await getServerSession(authOptions);
  const login = session?.githubLogin;
  const userId = (session?.user as unknown as { id?: string } | undefined)?.id ?? null;

  const username = uParam ?? login ?? null;
  const hasDbUrl = Boolean(process.env.DATABASE_URL);

  if (username) {
    const snap = await (async () => {
      try {
        return await prisma.snapshot.findFirst({
          where: { username },
          orderBy: { computedAt: "desc" },
        });
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        if (/password authentication failed/i.test(message)) {
          return { kind: "db_auth_failed", message: redactDbError(message) } as const;
        }
        if (/relation .*snapshot.* does not exist/i.test(message)) {
          return { kind: "db_migrations_missing", message: redactDbError(message) } as const;
        }
        return { kind: "db_error", message: redactDbError(message) } as const;
      }
    })();
    if (typeof snap === "object" && snap && "kind" in snap) {
      return (
        <div className="min-h-screen bg-black text-white">
          <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

          <main className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-20">
            <div className="text-xs font-semibold tracking-widest text-white/55">DEVPULSE / SPLOINK</div>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight md:text-5xl">
              {snap.kind === "db_migrations_missing"
                ? "Database not migrated."
                : snap.kind === "db_auth_failed"
                  ? "Database credentials invalid."
                  : "Database not connected."}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-white/65">
              {snap.kind === "db_migrations_missing" ? (
                <>
                  Your app can reach Postgres, but the schema tables aren&apos;t created yet. Run Prisma migrations
                  against your Neon database.
                </>
              ) : snap.kind === "db_auth_failed" ? (
                <>
                  Your app can reach Postgres, but the username/password in{" "}
                  <span className="font-mono text-white/80">DATABASE_URL</span> are incorrect. Copy the latest{" "}
                  <span className="font-semibold text-white/80">Direct connection string</span> from Neon and paste it
                  into <span className="font-mono text-white/80">.env</span>.
                </>
              ) : hasDbUrl ? (
                <>
                  Your app is configured to use Postgres, but your database isn&apos;t reachable.
                </>
              ) : (
                <>
                  Your app is configured to use Postgres, but{" "}
                  <span className="font-mono text-white/80">DATABASE_URL</span> isn&apos;t set.
                </>
              )}
            </p>

            <div className="mt-6 max-w-xl rounded-2xl border border-white/12 bg-white/[0.03] p-5 text-sm text-white/70">
              <div className="text-xs font-semibold tracking-widest text-white/55">LOCAL FIX</div>
              <div className="mt-2">
                {snap.kind === "db_migrations_missing" ? (
                  <>Create the tables with:</>
                ) : snap.kind === "db_auth_failed" ? (
                  <>Verify your connection string works with:</>
                ) : (
                  <>If you&apos;re using Neon, make sure your connection string is the direct (non-pooler) URL.</>
                )}
              </div>
              <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/80">
                <code>
                  {snap.kind === "db_migrations_missing"
                    ? "npx prisma migrate deploy"
                    : snap.kind === "db_auth_failed"
                      ? "npm run db:check"
                      : "npx prisma migrate deploy"}
                </code>
              </pre>
              <div className="mt-3">
                {process.env.NODE_ENV !== "production" ? (
                  <>
                    Error: <span className="font-mono text-white/80">{snap.message}</span>
                  </>
                ) : (
                  <>
                    Check <span className="font-mono text-white/80">DATABASE_URL</span> and your network access.
                  </>
                )}
              </div>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
              >
                Back to home
              </Link>
              <Link
                href="/recruiter"
                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
              >
                Recruiter →
              </Link>
            </div>
          </main>
        </div>
      );
    }
    if (!snap) {
      const gh = `https://github.com/${encodeURIComponent(username)}`;
      const isSelf =
        Boolean(session && login) &&
        login!.toLowerCase() === username.toLowerCase();
      return (
        <div className="min-h-screen bg-black text-white">
          <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

          <main className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-20">
            <header className="flex items-center justify-between">
              <div className="text-xs font-semibold tracking-widest text-white/55">DEVPULSE / SPLOINK</div>
              <div className="flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.03] p-1 text-xs font-semibold">
                <Link href="/" className="rounded-full px-3 py-1 text-white/70 hover:bg-white/10 hover:text-white">
                  Builder
                </Link>
                <Link
                  href="/jobs"
                  className="rounded-full px-3 py-1 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  Marketplace
                </Link>
                <Link
                  href="/recruiter"
                  className="rounded-full px-3 py-1 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  Recruiter
                </Link>
              </div>
            </header>

            <h1 className="mt-10 text-4xl font-semibold tracking-tight md:text-5xl">
              {username}
              <br />
              <span className="text-white/60">Card not generated yet.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-white/65">
              This user hasn&apos;t created a DevPulse snapshot yet, so there&apos;s no BuildScore card to show.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href={gh}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
              >
                View GitHub →
              </a>
              {isSelf ? <SyncButton /> : null}
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
              >
                Back to home
              </Link>
              <Link
                href="/jobs"
                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
              >
                Browse jobs →
              </Link>
            </div>

            <div className="mt-8 max-w-xl rounded-2xl border border-white/12 bg-white/[0.03] p-5 text-sm text-white/70">
              <div className="text-xs font-semibold tracking-widest text-white/55">HOW TO GENERATE</div>
              <div className="mt-2">
                {isSelf ? (
                  <>
                    Click <span className="font-semibold text-white/80">Generate / Update card</span> above.
                  </>
                ) : (
                  <>
                    If this is your username, connect GitHub on the homepage and click{" "}
                    <span className="font-semibold text-white/80">Generate / Update card</span>.
                  </>
                )}
              </div>
            </div>
          </main>
        </div>
      );
    }

    return (
      <UserCard
        username={username}
        buildScore={snap.buildScore}
        computedAtIso={snap.computedAt.toISOString()}
        metrics={snap.metrics}
        subScores={snap.subScores}
        languageMix={snap.languageMix}
        topArtifacts={snap.topArtifacts}
        calendar={snap.calendar}
        showOwnerControls={Boolean(session && login === username)}
        viewerUserId={userId}
        panel={panelParam}
        embed={embed}
      />
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-14">
        <header className="flex items-center justify-between">
          <div className="text-xs font-semibold tracking-widest text-white/55">DEVPULSE / SPLOINK</div>

          <div className="flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.03] p-1 text-xs font-semibold">
            <Link
              href="/"
              className="rounded-full bg-white/10 px-3 py-1 text-white hover:bg-white/15"
            >
              Builder
            </Link>
            <Link
              href="/jobs"
              className="rounded-full px-3 py-1 text-white/70 hover:bg-white/10 hover:text-white"
            >
              Marketplace
            </Link>
            <Link
              href="/recruiter"
              className="rounded-full px-3 py-1 text-white/70 hover:bg-white/10 hover:text-white"
            >
              Recruiter
            </Link>
          </div>
        </header>

        <div className="mt-14 grid flex-1 grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
              One link on your resume.
              <br />
              <span className="text-white/60">Verified builder signal in seconds.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/65">
              DevPulse turns GitHub telemetry into a monochrome, shareable card (BuildScore + subscores + artifacts).
              Recruiters get a company-wide pool and triage.
            </p>

          {error ? (
            <div className="mt-6 max-w-xl rounded-2xl border border-white/12 bg-white/[0.03] px-5 py-4 text-sm text-white/70">
              <div className="text-xs font-semibold tracking-widest text-white/55">AUTH ERROR</div>
              <div className="mt-2">
                GitHub sign-in failed (<span className="font-semibold text-white/80">{error}</span>). Check{" "}
                <span className="font-mono text-white/80">GITHUB_CLIENT_ID</span>,{" "}
                <span className="font-mono text-white/80">GITHUB_CLIENT_SECRET</span>, and{" "}
                <span className="font-mono text-white/80">NEXTAUTH_SECRET</span> in your <span className="font-mono text-white/80">.env</span>.
              </div>
            </div>
          ) : null}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              {!session ? (
                <SignInButton />
              ) : (
                <>
                  <SyncButton />
                  <SignOutButton />
                </>
              )}
              <Link
                href="/recruiter"
                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
              >
                Recruiter workspace →
              </Link>
              <Link
                href="/jobs"
                className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
              >
                Browse jobs →
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
                <div className="text-xs font-semibold tracking-widest text-white/55">BUILD</div>
                <div className="mt-2 text-sm text-white/70">BuildScore (0–1000) + transparent subscores.</div>
              </div>
              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
                <div className="text-xs font-semibold tracking-widest text-white/55">PROVE</div>
                <div className="mt-2 text-sm text-white/70">Verified signals: consistency, artifacts, language fingerprint.</div>
              </div>
              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
                <div className="text-xs font-semibold tracking-widest text-white/55">SHARE</div>
                <div className="mt-2 text-sm text-white/70">One page. One link. Built for resumes.</div>
              </div>
            </div>
          </div>

          <aside className="lg:col-span-5">
            <div className="grid grid-cols-1 gap-4">
              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
                <div className="text-xs font-semibold tracking-widest text-white/55">FOR BUILDERS</div>
                <div className="mt-3 text-2xl font-semibold tracking-tight">Generate your card.</div>
                <div className="mt-2 text-sm leading-6 text-white/65">
                  Connect GitHub → sync → share <span className="text-white/80">devpulse.io/username</span> on your resume.
                </div>
                <div className="mt-5 flex items-center gap-3">
                  {!session ? (
                    <SignInButton />
                  ) : (
                    <SyncButton />
                  )}
                  {session?.githubLogin ? (
                    <Link
                      href={`/${encodeURIComponent(session.githubLogin)}`}
                      className="text-sm font-semibold text-white/70 hover:text-white"
                    >
                      View my card →
                    </Link>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
                <div className="text-xs font-semibold tracking-widest text-white/55">FOR RECRUITERS</div>
                <div className="mt-3 text-2xl font-semibold tracking-tight">Inline ATS verification.</div>
                <div className="mt-2 text-sm leading-6 text-white/65">
                  Install the Chrome extension to see a 5-second verification overlay on candidate pages, with a side panel
                  for details and a one-click “Add to Sploink”.
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <Link
                    href="/extension/install"
                    className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
                  >
                    Install extension →
                  </Link>
                  <Link
                    href="/extension/connect"
                    className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
                  >
                    Connect token →
                  </Link>
                </div>
                <div className="mt-4 rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-xs text-white/55">
                  <div className="font-semibold tracking-widest text-white/55">WORKSPACE</div>
                  <div className="mt-2 text-white/60">
                    Create a workspace → get a public intake link → stage candidates in a company-wide pool.
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <Link
                    href="/recruiter"
                    className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
                  >
                    Open recruiter workspace →
                  </Link>
                  <div className="text-xs text-white/45">Public intake lives at <span className="text-white/70">/c/&lt;company&gt;</span></div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
