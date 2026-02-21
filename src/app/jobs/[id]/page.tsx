import { notFound } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SignInButton } from "@/components/AuthControls";
import { JobApplyForm } from "@/components/market/JobApplyForm";

export const dynamic = "force-dynamic";

export default async function JobPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const session = await getServerSession(authOptions);

  const job = await prisma.job.findUnique({
    where: { id },
    include: { company: { select: { name: true, slug: true } } },
  });

  if (!job || !job.active) notFound();

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-20">
        <div className="text-xs font-semibold tracking-widest text-white/55">MARKETPLACE</div>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">
          {job.title}
          <br />
          <span className="text-white/60">{job.company.name}</span>
        </h1>
        <div className="mt-4 text-sm text-white/60">{job.location ? job.location : "Location flexible"}</div>

        <p className="mt-6 text-base leading-7 text-white/65">
          Apply with your DevPulse link (or GitHub username). You can also apply to the company’s general pool at{" "}
          <Link className="font-semibold text-white/80 hover:text-white" href={`/c/${encodeURIComponent(job.company.slug)}`}>
            /c/{job.company.slug}
          </Link>
          .
        </p>

        {job.description ? (
          <div className="mt-8 whitespace-pre-wrap rounded-2xl border border-white/12 bg-white/[0.03] p-6 text-sm leading-6 text-white/70">
            {job.description}
          </div>
        ) : null}

        <div className="mt-8 rounded-2xl border border-white/12 bg-white/[0.03] p-6">
          {session ? (
            <JobApplyForm jobId={job.id} companyName={job.company.name} roleTitle={job.title} />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="text-sm text-white/70">
                Sign in with GitHub to apply. We use your DevPulse profile as your application identity.
              </div>
              <SignInButton callbackUrl={`/jobs/${encodeURIComponent(job.id)}`} />
            </div>
          )}
        </div>

        <div className="mt-6 text-xs text-white/45">
          Tip: If you haven’t generated your card yet, go to the homepage, connect GitHub, and click “Generate / Update
          card”.
        </div>
      </main>
    </div>
  );
}

