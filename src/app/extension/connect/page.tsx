import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { SignInButton } from "@/components/AuthControls";
import { TokenFetcher } from "@/app/extension/connect/TokenFetcher";

export const dynamic = "force-dynamic";

export default async function ExtensionConnectPage() {
  const session = await getServerSession(authOptions);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.22] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto w-full max-w-3xl px-6 py-14">
        <div className="text-xs font-semibold tracking-widest text-white/55">DEV PULSE · EXTENSION</div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Connect your extension</h1>
        <p className="mt-3 text-sm text-white/60">
          This generates a short-lived token the local Chrome extension can use to fetch GitHub verification signals. Treat
          it like a password.
        </p>

        <div className="mt-8 space-y-4">
          {!session ? (
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
              <div className="text-sm font-semibold">Sign in required</div>
              <div className="mt-1 text-sm text-white/60">Connect GitHub to mint an extension token.</div>
              <div className="mt-4">
                <SignInButton callbackUrl="/extension/connect" />
              </div>
            </div>
          ) : (
            <TokenFetcher />
          )}

          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-6">
            <div className="text-sm font-semibold">How to use</div>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-white/70">
              <li>Open the extension’s side panel.</li>
              <li>Click “Connect”.</li>
              <li>Paste the token from above.</li>
              <li>Refresh the ATS candidate page to see the overlay.</li>
            </ol>
          </div>
        </div>
      </main>
    </div>
  );
}

