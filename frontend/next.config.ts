import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from "next/constants";
import path from "node:path";
import { config as loadEnv } from "dotenv";

// Local dev convenience: allow repo-root `.env` to drive `frontend/` as well.
// This lets you keep a single OAuth config at the top level.
// `override: true` ensures later duplicates in the file win (useful if you accidentally
// re-declare a var with an empty value earlier in `.env`).
loadEnv({ path: path.resolve(__dirname, "../.env"), override: true });

export default function nextConfig(phase: string): NextConfig {
  const isProd = phase === PHASE_PRODUCTION_BUILD || phase === PHASE_PRODUCTION_SERVER;
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;
  const isVercel = process.env.VERCEL === "1";

  return {
    reactStrictMode: true,
    experimental: {
      // Allow importing backend logic from outside `frontend/`.
      externalDir: true,
    },
    // Prevent `next build` from clobbering `.next` while `next dev` is running.
    // Local dev uses `.next`, local prod build/start uses `.next-prod`.
    // On Vercel, keep the default `.next` output directory so the platform can detect Next.js build output.
    distDir: isDev ? ".next" : isProd ? (isVercel ? ".next" : ".next-prod") : undefined,
  };
}
