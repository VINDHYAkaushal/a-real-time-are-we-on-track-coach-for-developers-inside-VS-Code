import { notFound, redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/recruiterAuth";
import { JobApplicants } from "@/components/recruiter/JobApplicants";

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

  return <JobApplicants jobId={job.id} />;
}

