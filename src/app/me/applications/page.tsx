import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function MyApplicationsPage() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as unknown as { id?: string } | undefined)?.id ?? null;
  if (!userId) redirect("/");

  const apps = await prisma.application.findMany({
    where: { userId },
    include: {
      job: { select: { id: true, title: true, location: true, company: { select: { name: true, slug: true } } } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto w-full max-w-6xl px-6 py-12">
        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-semibold tracking-widest text-white/55">BUILDER</div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">My applications</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/60">
              Track your status across roles.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href="/me/jobs"
                className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
              >
                Browse jobs →
              </Link>
              <Link
                href="/jobs"
                className="rounded-full border border-white/12 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:border-white/25 hover:bg-white/10"
              >
                Public board →
              </Link>
            </div>
          </div>
        </header>

        <section className="mt-8 rounded-2xl border border-white/12 bg-white/[0.03] p-5">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-xs font-semibold tracking-widest text-white/55">
                <tr>
                  <th className="py-2 pr-4">ROLE</th>
                  <th className="py-2 pr-4">COMPANY</th>
                  <th className="py-2 pr-4">STAGE</th>
                  <th className="py-2 pr-2">UPDATED</th>
                </tr>
              </thead>
              <tbody className="text-white/85">
                {apps.length ? (
                  apps.map((a) => (
                    <tr key={a.id} className="border-t border-white/10">
                      <td className="py-3 pr-4">
                        <Link
                          className="font-semibold text-white hover:text-white/80"
                          href={`/jobs/${encodeURIComponent(a.job.id)}`}
                        >
                          {a.job.title}
                        </Link>
                        <div className="mt-1 text-xs text-white/45">{a.job.location ?? "Location flexible"}</div>
                      </td>
                      <td className="py-3 pr-4 text-white/70">
                        {a.job.company.name}
                        <div className="mt-1 text-xs text-white/45">/c/{a.job.company.slug}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="rounded-full border border-white/12 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80">
                          {a.stage}
                        </span>
                      </td>
                      <td className="py-3 pr-2 text-white/55">
                        {new Date(a.updatedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-6 text-white/60" colSpan={4}>
                      No applications yet. Browse jobs to apply.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}

