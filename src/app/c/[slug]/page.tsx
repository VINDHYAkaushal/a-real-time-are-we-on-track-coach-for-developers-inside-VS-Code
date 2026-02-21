import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { IntakeForm } from "@/components/recruiter/IntakeForm";

export const dynamic = "force-dynamic";

export default async function CompanyIntakePage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const company = await prisma.company.findUnique({ where: { slug } });
  if (!company) notFound();

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-20">
        <div className="text-xs font-semibold tracking-widest text-white/55">DEVPULSE / SPLOINK</div>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">
          {company.name}
          <br />
          <span className="text-white/60">Candidate intake</span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-white/65">
          Paste your DevPulse link (or GitHub username). This adds you to the company’s review pool.
        </p>

        <div className="mt-8 rounded-2xl border border-white/12 bg-white/[0.03] p-6">
          <IntakeForm companySlug={company.slug} />
        </div>

        <p className="mt-6 text-xs text-white/45">
          Tip: If you haven’t generated your card yet, go to the homepage, connect GitHub, and click
          “Generate / Update card”.
        </p>
      </main>
    </div>
  );
}

