import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-20">
        <div className="text-xs font-semibold tracking-widest text-white/55">RECRUITER</div>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">
          404
          <br />
          <span className="text-white/60">Job not found.</span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-white/65">
          This job id doesn&apos;t exist, or it belongs to a different company workspace. Open your recruiter dashboard,
          go to <span className="font-semibold text-white/80">Jobs</span>, then click{" "}
          <span className="font-semibold text-white/80">Review</span> to get a valid link.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href="/recruiter"
            className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
          >
            Back to recruiter
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
          >
            Back to home
          </Link>
        </div>
      </main>
    </div>
  );
}

