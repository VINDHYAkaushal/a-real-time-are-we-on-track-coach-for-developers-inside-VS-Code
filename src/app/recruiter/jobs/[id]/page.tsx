import { notFound, redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/recruiterAuth";
import { JobApplicants } from "@/components/recruiter/JobApplicants";
import { ResumeViewer } from "@/components/recruiter/ResumeViewer";

export const dynamic = "force-dynamic";

export default async function RecruiterJobApplicantsPage(props: { params: Promise<{ id: string }> }) {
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
    select: { id: true, companyId: true },
  });
  if (!job || job.companyId !== membership.companyId) notFound();

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main id="top" className="relative mx-auto w-full max-w-7xl px-6 py-12">
        <JobApplicants jobId={job.id} variant="section" resumeHref="#resume" resumeLabel="Resume analysis ↓" />

        <section id="resume" className="mt-12 scroll-mt-28">
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER</div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">Resume analysis</h2>
              <div className="mt-2 text-sm text-white/60">
                Upload a PDF, review extracted evidence, then add it to this job.
              </div>
            </div>
            <a
              href="#top"
              className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
            >
              Back to applicants ↑
            </a>
          </div>

          <div className="mt-6">
            <ResumeViewer jobId={job.id} />
          </div>
        </section>
      </main>
    </div>
  );
}

