import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function clip(s: string, n: number) {
  const v = s.trim().replace(/\s+/g, " ");
  return v.length > n ? `${v.slice(0, n)}…` : v;
}

export default async function MyJobsPage() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as unknown as { id?: string } | undefined)?.id ?? null;
  if (!userId) redirect("/");

  const jobs = await prisma.job.findMany({
    where: { active: true },
    include: { company: { select: { name: true, slug: true } } },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  const applied = await prisma.application.findMany({
    where: { userId, jobId: { in: jobs.map((j) => j.id) } },
    select: { jobId: true, stage: true, updatedAt: true },
    take: 2000,
  });
  const appliedByJob = new Map(applied.map((a) => [a.jobId, a]));

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto w-full max-w-6xl px-6 py-12">
        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-semibold tracking-widest text-white/55">BUILDER</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Jobs for you</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/60">
              Same roles as the public board, but with your application status.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href="/jobs"
                className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
              >
                Public board →
              </Link>
              <Link
                href="/me/applications"
                className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
              >
                My applications →
              </Link>
            </div>
          </div>
        </header>

        <section className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
          {jobs.length ? (
            jobs.map((j) => {
              const app = appliedByJob.get(j.id) ?? null;
              return (
                <Link
                  key={j.id}
                  href={`/jobs/${encodeURIComponent(j.id)}`}
                  className="group rounded-2xl border border-white/12 bg-white/[0.03] p-6 hover:border-white/25 hover:bg-white/[0.05]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold tracking-widest text-white/55">
                        {j.company.name}
                      </div>
                      <div className="mt-3 text-xl font-semibold tracking-tight">{j.title}</div>
                      <div className="mt-2 text-sm text-white/65">
                        {j.location ? j.location : "Location flexible"}
                      </div>
                    </div>
                    {app ? (
                      <div className="flex flex-col items-end gap-2">
                        <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
                          Applied · {app.stage}
                        </span>
                        <div className="text-xs font-semibold text-white/55">
                          {new Date(app.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                    ) : null}
                  </div>
                  {j.description ? (
                    <div className="mt-4 text-sm leading-6 text-white/60">
                      {clip(j.description, 160)}
                    </div>
                  ) : null}
                  <div className="mt-5 text-sm font-semibold text-white/70 group-hover:text-white">
                    View →
                  </div>
                </Link>
              );
            })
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

