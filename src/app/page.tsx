import Link from "next/link";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { SignInButton, SignOutButton } from "@/components/AuthControls";
import { SyncButton } from "@/components/SyncButton";

export const dynamic = "force-dynamic";

export default async function Home(props: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const searchParams = (await props.searchParams) ?? {};
  const error = typeof searchParams.error === "string" ? searchParams.error : undefined;

  const session = await getServerSession(authOptions);
  const login = session?.githubLogin;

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
                {login ? (
                  <Link
                    href={`/u/${login}`}
                    className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
                  >
                    View my card
                  </Link>
                ) : null}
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
