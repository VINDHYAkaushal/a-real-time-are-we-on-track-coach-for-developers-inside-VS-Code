import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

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

  const snap = await prisma.snapshot.findFirst({
    where: { username: uParam },
    orderBy: { computedAt: "desc" },
  });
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
  const embed = searchParams.embed === "1" || searchParams.embed === "true";

  const session = await getServerSession(authOptions);
  const login = session?.githubLogin;

  const username = uParam ?? login ?? null;

  if (username) {
    const snap = await prisma.snapshot.findFirst({
      where: { username },
      orderBy: { computedAt: "desc" },
    });
    if (!snap) notFound();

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
        embed={embed}
      />
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-20">
        <div className="flex flex-col gap-6">
          <div className="text-xs font-semibold tracking-widest text-white/55">
            DEVPULSE / SPLOINK
          </div>
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
            A verified builder card.
            <br />
            <span className="text-white/60">More honest than a resume.</span>
          </h1>
          <p className="max-w-xl text-base leading-7 text-white/65">
            Connect GitHub, generate a one-page monochrome card, and drop the link on your resume.
          </p>

          {error ? (
            <div className="max-w-xl rounded-2xl border border-white/12 bg-white/[0.03] px-5 py-4 text-sm text-white/70">
              <div className="text-xs font-semibold tracking-widest text-white/55">AUTH ERROR</div>
              <div className="mt-2">
                GitHub sign-in failed (<span className="font-semibold text-white/80">{error}</span>). Check{" "}
                <span className="font-mono text-white/80">GITHUB_CLIENT_ID</span>,{" "}
                <span className="font-mono text-white/80">GITHUB_CLIENT_SECRET</span>, and{" "}
                <span className="font-mono text-white/80">NEXTAUTH_SECRET</span> in your <span className="font-mono text-white/80">.env</span>.
              </div>
            </div>
          ) : null}

          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
            {!session ? (
              <SignInButton />
            ) : (
              <>
                <SyncButton />
                <SignOutButton />
              </>
            )}
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
              <div className="text-xs font-semibold tracking-widest text-white/55">BUILD</div>
              <div className="mt-2 text-sm text-white/70">
                BuildScore (0–1000) + transparent subscores.
              </div>
            </div>
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
              <div className="text-xs font-semibold tracking-widest text-white/55">PROVE</div>
              <div className="mt-2 text-sm text-white/70">
                Verified signals: consistency, artifacts, language fingerprint.
              </div>
            </div>
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5">
              <div className="text-xs font-semibold tracking-widest text-white/55">SHARE</div>
              <div className="mt-2 text-sm text-white/70">
                One page. One link. Built for resumes.
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
