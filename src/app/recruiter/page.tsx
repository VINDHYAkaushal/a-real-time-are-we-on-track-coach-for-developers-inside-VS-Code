import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SignInButton } from "@/components/AuthControls";
import { RecruiterCreateCompany } from "@/components/recruiter/RecruiterCreateCompany";
import { RecruiterDashboard } from "@/components/recruiter/RecruiterDashboard";

export const dynamic = "force-dynamic";

export default async function RecruiterPage() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!session || !userId) {
    return (
      <div className="min-h-screen bg-black text-white">
        <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />
        <main className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-20">
          <div className="text-xs font-semibold tracking-widest text-white/55">DEVPULSE / SPLOINK</div>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">
            Recruiter workspace.
            <br />
            <span className="text-white/60">Company-wide pool and triage.</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-white/65">
            Sign in to create a workspace, collate candidates, and get fast, verified signal.
          </p>
          <div className="mt-8">
            <SignInButton callbackUrl="/recruiter" />
          </div>
        </main>
      </div>
    );
  }

  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) {
    return <RecruiterCreateCompany />;
  }

  return (
    <RecruiterDashboard
      company={{
        id: membership.company.id,
        name: membership.company.name,
        slug: membership.company.slug,
        role: membership.role,
      }}
    />
  );
}

