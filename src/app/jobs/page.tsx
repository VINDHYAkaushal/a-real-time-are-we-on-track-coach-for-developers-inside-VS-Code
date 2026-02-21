import Link from "next/link";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SignInButton } from "@/components/AuthControls";

export const dynamic = "force-dynamic";

function clip(s: string, n: number) {
  const v = s.trim().replace(/\s+/g, " ");
  return v.length > n ? `${v.slice(0, n)}…` : v;
}

export default async function JobsPage(props: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = (await props.searchParams) ?? {};
  const q = typeof searchParams.q === "string" ? searchParams.q.trim() : "";

  const session = await getServerSession(authOptions);
  const userId = (session?.user as unknown as { id?: string } | undefined)?.id ?? null;

  const jobs = await prisma.job.findMany({
    where: {
      active: true,
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { description: { contains: q } },
              { company: { name: { contains: q } } },
              { company: { slug: { contains: q } } },
            ],
          }
        : {}),
    },
    include: {
      company: { select: { name: true, slug: true } },
      _count: { select: { applications: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  const appliedSet = new Set<string>();
  if (userId && jobs.length) {
    const applied = await prisma.application.findMany({
      where: { userId, jobId: { in: jobs.map((j) => j.id) } },
      select: { jobId: true },
      take: 2000,
    });
    for (const a of applied) appliedSet.add(a.jobId);
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto w-full max-w-6xl px-6 py-12">
        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-semibold tracking-widest text-white/55">MARKETPLACE</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Open roles</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/60">
              Browse roles and apply with your GitHub-backed DevPulse profile.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {session ? (
                <>
                  <Link
                    href="/me/jobs"
                    className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
                  >
                    My jobs →
                  </Link>
                  <Link
                    href="/me/applications"
                    className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
                  >
                    My applications →
                  </Link>
                </>
              ) : (
                <SignInButton callbackUrl="/jobs" />
              )}
            </div>
          </div>

          <form className="flex items-center gap-2">
            <input
              name="q"
              defaultValue={q}
              placeholder="Search company / role"
              className="w-full rounded-full border border-white/12 bg-black/40 px-4 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-white/20 md:w-[320px]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
            >
              Search
            </button>
          </form>
        </header>

        <section className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
          {jobs.length ? (
            jobs.map((j) => (
              <Link
                key={j.id}
                href={`/jobs/${encodeURIComponent(j.id)}`}
                className="group rounded-2xl border border-white/12 bg-white/[0.03] p-6 hover:border-white/25 hover:bg-white/[0.05]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold tracking-widest text-white/55">
                      {j.company.name} · /c/{j.company.slug}
                    </div>
                    <div className="mt-3 text-xl font-semibold tracking-tight">{j.title}</div>
                    <div className="mt-2 text-sm text-white/65">
                      {j.location ? j.location : "Location flexible"}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    {appliedSet.has(j.id) ? (
                      <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
                        Applied
                      </span>
                    ) : null}
                    <div className="text-xs font-semibold text-white/55">
                      {j._count.applications} applicant{j._count.applications === 1 ? "" : "s"}
                    </div>
                  </div>
                </div>
                {j.description ? (
                  <div className="mt-4 text-sm leading-6 text-white/60">
                    {clip(j.description, 160)}
                  </div>
                ) : null}
                <div className="mt-5 text-sm font-semibold text-white/70 group-hover:text-white">
                  View & apply →
                </div>
              </Link>
            ))
          ) : (
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6 text-sm text-white/65">
              No active jobs yet.
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

