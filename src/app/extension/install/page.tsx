import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ExtensionInstallPage() {
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto w-full max-w-3xl px-6 py-14">
        <div className="text-xs font-semibold tracking-widest text-white/55">DEV PULSE · EXTENSION</div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Install the Chrome extension (local)</h1>
        <p className="mt-3 text-sm text-white/60">
          This installs the extension as an <span className="font-semibold text-white/80">unpacked</span> build (no Chrome
          Web Store required). You’ll get an inline ATS overlay plus a right-side panel.
        </p>

        <div className="mt-8 space-y-4">
          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
            <div className="text-sm font-semibold">1) Build the extension</div>
            <p className="mt-2 text-sm text-white/60">
              In your repo root, run:
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/80">
              <code>{`cd "webextension/Web Extension Candidate Tool"
npm i
npm run build`}</code>
            </pre>
            <p className="mt-3 text-sm text-white/60">
              That generates a <span className="font-mono text-white/80">dist/</span> folder containing{" "}
              <span className="font-mono text-white/80">manifest.json</span>.
            </p>
          </div>

          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
            <div className="text-sm font-semibold">2) Load unpacked in Chrome</div>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-white/70">
              <li>
                Open <span className="font-mono text-white/80">chrome://extensions</span>
              </li>
              <li>Enable Developer mode</li>
              <li>
                Click <span className="font-semibold text-white/80">Load unpacked</span>
              </li>
              <li>
                Select the folder{" "}
                <span className="font-mono text-white/80">webextension/Web Extension Candidate Tool/dist</span>
              </li>
            </ol>
          </div>

          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
            <div className="text-sm font-semibold">3) Connect token (required)</div>
            <p className="mt-2 text-sm text-white/60">
              The extension needs a token to fetch verification signals from your app.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/extension/connect"
                className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:bg-zinc-200"
              >
                Connect extension →
              </Link>
              <p className="text-xs text-white/45">
                Mint token → paste into side panel → refresh ATS page.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
            <div className="text-sm font-semibold">4) Use it in the ATS</div>
            <p className="mt-2 text-sm text-white/60">
              Open a candidate profile page with a GitHub link. You’ll see the DevPulse overlay in the bottom-right. Click{" "}
              <span className="font-semibold text-white/80">View details</span> to open the side panel.
            </p>
            <p className="mt-3 text-xs text-white/45">
              Tip: For local testing, we enabled the overlay on <span className="font-mono text-white/80">http://localhost/*</span>{" "}
              and <span className="font-mono text-white/80">http://127.0.0.1/*</span>.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
            >
              Back to home
            </Link>
            <Link
              href="/recruiter"
              className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-medium text-white hover:border-white/30 hover:bg-white/10"
            >
              Recruiter →
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

