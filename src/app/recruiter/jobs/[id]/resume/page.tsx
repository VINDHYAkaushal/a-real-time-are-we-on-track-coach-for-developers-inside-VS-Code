import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/recruiterAuth";
import { ResumeViewer } from "@/components/recruiter/ResumeViewer";

export const dynamic = "force-dynamic";

export default async function RecruiterJobResumePage(props: { params: Promise<{ id: string }> }) {
  const { userId } = await requireUserId();
  if (!userId) redirect("/recruiter");

  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) redirect("/recruiter");

  const { id } = await props.params;
  const job = await prisma.job.findUnique({
    where: { id },
    select: { id: true, title: true, companyId: true },
  });
  if (!job || job.companyId !== membership.companyId) notFound();

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto w-full max-w-7xl px-6 py-10">
        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER</div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">Resume viewer</h1>
            <div className="mt-2 text-sm text-white/60">
              {membership.company.name} · <span className="text-white/80">{job.title}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/recruiter/jobs/${encodeURIComponent(job.id)}`}
              className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
            >
              ← Back to applicants
            </Link>
          </div>
        </header>

        <div className="mt-8">
          <ResumeViewer jobId={job.id} />
        </div>
      </main>
    </div>
  );
}

