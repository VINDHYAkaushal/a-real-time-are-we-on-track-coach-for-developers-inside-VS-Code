import { ImageResponse } from "next/og";
import React from "react";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ username: string }> },
) {
  const { username } = await ctx.params;

  // Edge runtime can't access Prisma directly. Fetch minimal data from our Node API.
  // Use a relative URL; Next will resolve it against the request origin.
  const origin = new URL(req.url).origin;
  const res = await fetch(
    `${origin}/api/og-data?u=${encodeURIComponent(username)}`,
    { cache: "no-store" },
  ).catch(() => null);

  const data = res && res.ok ? ((await res.json()) as unknown as {
    name: string | null;
    login: string;
    buildScore: number;
    tier: string;
    topLanguage: string | null;
  }) : null;

  const name = data?.name ?? data?.login ?? username;
  const score = typeof data?.buildScore === "number" ? data.buildScore : null;
  const tier = typeof data?.tier === "string" ? data.tier : null;
  const topLanguage = typeof data?.topLanguage === "string" ? data.topLanguage : null;

  const e = React.createElement;

  return new ImageResponse(
    e(
      "div",
      {
        style: {
          width: "1200px",
          height: "630px",
          backgroundColor: "#000",
          color: "#fff",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial",
          letterSpacing: "-0.02em",
        },
      },
      e(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: "16px" } },
        e(
          "div",
          { style: { display: "flex", fontSize: 16, opacity: 0.6, letterSpacing: "0.22em" } },
          "DEVPULSE / SPLOINK",
        ),
        e(
          "div",
          { style: { display: "flex", fontSize: 48, fontWeight: 700, lineHeight: 1.05 } },
          name,
        ),
        e(
          "div",
          { style: { display: "flex", fontSize: 22, opacity: 0.7 } },
          "Verified builder card from GitHub telemetry.",
        ),
      ),
      e(
        "div",
        {
          style: {
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: "24px",
            border: "1px solid rgba(255,255,255,0.16)",
            borderRadius: "24px",
            padding: "28px",
            background: "rgba(255,255,255,0.03)",
          },
        },
        e(
          "div",
          { style: { display: "flex", flexDirection: "column", gap: "10px" } },
          e(
            "div",
            { style: { display: "flex", fontSize: 14, opacity: 0.6, letterSpacing: "0.22em" } },
            "BUILDSCORE",
          ),
          e(
            "div",
            { style: { display: "flex", alignItems: "baseline", gap: "14px" } },
            e("div", { style: { display: "flex", fontSize: 72, fontWeight: 700 } }, score ?? "—"),
            e("div", { style: { display: "flex", fontSize: 20, opacity: 0.65 } }, "/ 1000"),
          ),
        ),
        e(
          "div",
          { style: { display: "flex", gap: "18px", alignItems: "flex-end" } },
          topLanguage
            ? e(
                "div",
                {
                  style: {
                    display: "flex",
                    padding: "10px 14px",
                    borderRadius: "999px",
                    border: "1px solid rgba(255,255,255,0.16)",
                    background: "rgba(255,255,255,0.05)",
                    fontSize: 16,
                    opacity: 0.9,
                  },
                },
                topLanguage,
              )
            : null,
          e(
            "div",
            {
              style: {
                width: 72,
                height: 72,
                borderRadius: 18,
                border: "1px solid rgba(255,255,255,0.18)",
                background: "rgba(255,255,255,0.06)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 34,
                fontWeight: 700,
              },
            },
            tier ?? "—",
          ),
        ),
      ),
    ),
    {
      width: 1200,
      height: 630,
    },
  );
}

export async function HEAD(req: Request, ctx: { params: Promise<{ username: string }> }) {
  try {
    const res = (await GET(req, ctx)) as Response;
    return new Response(null, { status: res.status, headers: res.headers });
  } catch {
    return new Response(null, { status: 500 });
  }
}

