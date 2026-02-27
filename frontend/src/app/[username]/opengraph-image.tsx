import { ImageResponse } from "@vercel/og";
import { mockBuildScore, mockSubScores } from "@/lib/identityMock";
import { headers } from "next/headers";

export const runtime = "edge";

export const alt = "Sploink Profile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type OgData = {
  ok: true;
  username: string;
  buildScore: number;
  tier: "S" | "A" | "B" | "C";
  topLangs: string[];
  summarySnippet: string | null;
  subScores: { consistency: number; velocity: number; depth: number; breadth: number; community: number };
};

async function getBaseUrlFromHeaders(): Promise<string> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return "https://sploinkrecruiter.vercel.app";
  return `${proto}://${host}`;
}

export default async function OGImage({ params }: { params: Promise<{ username: string }> }) {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw || "");

  let data: OgData | null = null;
  try {
    const baseUrl = await getBaseUrlFromHeaders();
    const res = await fetch(`${baseUrl}/api/og-data/${encodeURIComponent(username)}`, {
      // Cache: allow CDN reuse.
      cache: "force-cache",
      next: { revalidate: 3600 },
    });
    if (res.ok) data = (await res.json().catch(() => null)) as OgData | null;
  } catch {
    data = null;
  }

  const sub = data?.subScores ?? mockSubScores(username);
  const buildScore = typeof data?.buildScore === "number" ? data.buildScore : mockBuildScore(sub);
  const tier = data?.tier ?? (buildScore >= 850 ? "S" : buildScore >= 700 ? "A" : buildScore >= 500 ? "B" : "C");
  const topLangs = data?.topLangs ?? [];
  const langLine = topLangs.length > 0 ? topLangs.join(" / ") : "Developer";
  const summarySnippet = data?.summarySnippet ?? null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          fontFamily: "monospace, ui-monospace, 'Courier New'",
          background: "linear-gradient(135deg, #05070b 0%, #070b14 55%, #05060a 100%)",
          color: "white",
        }}
      >
        {/* Green glow */}
        <div
          style={{
            position: "absolute",
            top: "-100px",
            right: "-50px",
            width: "600px",
            height: "600px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(34,197,94,0.15) 0%, transparent 70%)",
          }}
        />

        {/* Top row: logo + username */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            {/* Avatar circle */}
            <div
              style={{
                width: "72px",
                height: "72px",
                borderRadius: "50%",
                border: "2px solid rgba(52, 211, 153, 0.6)",
                background: "rgba(52, 211, 153, 0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                fontWeight: 700,
                color: "#34d399",
              }}
            >
              {username.slice(0, 2).toUpperCase()}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: "36px", fontWeight: 800, letterSpacing: "-1px" }}>
                {username}
              </div>
              <div style={{ fontSize: "16px", color: "#94a3b8", marginTop: "2px" }}>
                {langLine}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "3px",
                color: "#71717a",
                textTransform: "uppercase" as const,
              }}
            >
              SPLOINK
            </div>
          </div>
        </div>

        {/* Middle: BuildScore + AI snippet */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "48px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "3px", color: "#71717a", textTransform: "uppercase" as const }}>
              BuildScore
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "12px", marginTop: "8px" }}>
              <div style={{ fontSize: "96px", fontWeight: 900, color: "#34d399", letterSpacing: "-4px", lineHeight: 1 }}>
                {buildScore}
              </div>
              <div style={{ fontSize: "24px", color: "#52525b" }}>/ 1000</div>
            </div>
            <div
              style={{
                marginTop: "12px",
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <div
                style={{
                  padding: "6px 16px",
                  borderRadius: "8px",
                  border: "1px solid rgba(52,211,153,0.3)",
                  background: "rgba(52,211,153,0.1)",
                  fontSize: "14px",
                  fontWeight: 700,
                  color: "#34d399",
                }}
              >
                Tier {tier}
              </div>
            </div>
          </div>

          {summarySnippet && (
            <div
              style={{
                maxWidth: "480px",
                fontSize: "16px",
                lineHeight: "1.6",
                color: "#a1a1aa",
                fontStyle: "italic",
              }}
            >
              &ldquo;{summarySnippet}&rdquo;
            </div>
          )}
        </div>

        {/* Bottom: sub-scores bar */}
        <div style={{ display: "flex", gap: "24px", alignItems: "center" }}>
          {[
            { label: "CON", value: sub.consistency, color: "#34d399" },
            { label: "VEL", value: sub.velocity, color: "#60a5fa" },
            { label: "DEP", value: sub.depth, color: "#818cf8" },
            { label: "BRD", value: sub.breadth, color: "#c084fc" },
            { label: "COM", value: sub.community, color: "#f472b6" },
          ].map((s) => (
            <div key={s.label} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ fontSize: "11px", letterSpacing: "2px", color: "#52525b", fontWeight: 600 }}>{s.label}</div>
              <div style={{ width: "80px", height: "4px", borderRadius: "2px", background: "#1c1c22" }}>
                <div style={{ width: `${s.value}%`, height: "4px", borderRadius: "2px", background: s.color }} />
              </div>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#a1a1aa" }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
