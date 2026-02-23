import { readLatestSnapshot } from "@/lib/snapshotStore";
import type { Snapshot } from "@/lib/snapshotTypes";
import { mockBuildScore, mockRepos, mockSubScores } from "@/lib/identityMock";

export const runtime = "nodejs";

type Platform = "x" | "linkedin" | "instagram_square" | "instagram_story" | "default";

function escapeXml(s: string) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function tierFromScore(buildScore: number) {
  return buildScore >= 850 ? "S" : buildScore >= 700 ? "A" : buildScore >= 500 ? "B" : "C";
}

function topLangs(snapshot: Snapshot | null, username: string) {
  const repos = snapshot?.repos?.length ? snapshot.repos : mockRepos(username, 42);
  const counts = new Map<string, number>();
  for (const r of repos) {
    const lang = r.primaryLanguage;
    if (!lang) continue;
    counts.set(lang, (counts.get(lang) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k);
}

function platformFromQuery(v: string | null): Platform {
  if (v === "x" || v === "linkedin" || v === "instagram_square" || v === "instagram_story") return v;
  return "default";
}

function sizeForPlatform(p: Platform) {
  if (p === "instagram_story") return { w: 1080, h: 1920 };
  if (p === "instagram_square") return { w: 1080, h: 1080 };
  // X + LinkedIn both like 1200x630
  return { w: 1200, h: 630 };
}

export async function GET(req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw || "");

  const url = new URL(req.url);
  const platform = platformFromQuery(url.searchParams.get("platform"));
  const download = url.searchParams.get("download") === "1";

  const latest = (await readLatestSnapshot(username)) as Snapshot | null;
  const sub = latest?.subScores ?? mockSubScores(username);
  const buildScore = latest?.buildScore ?? mockBuildScore(sub);
  const tier = tierFromScore(buildScore);
  const langs = topLangs(latest, username);

  const { w, h } = sizeForPlatform(platform);
  const title = `@${username}`;
  const subtitle = langs.length ? langs.join(" • ") : "Behavioral identity snapshot";
  const scoreLabel = "BUILDSCORE";

  const isTall = h > w;
  const pad = isTall ? 96 : 88;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(
    title,
  )}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#05070b"/>
      <stop offset="55%" stop-color="#070b14"/>
      <stop offset="100%" stop-color="#05060a"/>
    </linearGradient>
    <radialGradient id="glow" cx="60%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#22c55e" stop-opacity="0.18"/>
      <stop offset="55%" stop-color="#22c55e" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#22c55e" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <circle cx="${Math.round(w * 0.63)}" cy="${Math.round(h * 0.28)}" r="${Math.round(
    Math.max(w, h) * 0.32,
  )}" fill="url(#glow)"/>

  <g opacity="0.18">
    ${Array.from({ length: 8 })
      .map((_, i) => {
        const y = Math.round((h / 10) * (i + 1));
        return `<path d="M0 ${y} H${w}" stroke="#ffffff" stroke-width="1" />`;
      })
      .join("\n    ")}
  </g>

  <g transform="translate(${pad} ${pad})">
    <text x="0" y="0" fill="#a1a1aa" font-family="ui-sans-serif, system-ui, -apple-system" font-size="16" font-weight="700" letter-spacing="4">
      DEVPULSE
    </text>

    <text x="0" y="${isTall ? 90 : 70}" fill="#ffffff" font-family="ui-sans-serif, system-ui, -apple-system" font-size="${
      isTall ? 72 : 56
    }" font-weight="800">
      ${escapeXml(title)}
    </text>

    <text x="0" y="${isTall ? 146 : 110}" fill="#cbd5e1" font-family="ui-sans-serif, system-ui, -apple-system" font-size="${
      isTall ? 26 : 22
    }" font-weight="600" opacity="0.82">
      ${escapeXml(subtitle)}
    </text>

    <g transform="translate(0 ${isTall ? 240 : 190})">
      <rect x="0" y="0" width="${isTall ? 760 : 520}" height="${isTall ? 360 : 270}" rx="26" fill="#ffffff" opacity="0.06" stroke="#ffffff" stroke-opacity="0.12"/>

      <text x="34" y="62" fill="#a1a1aa" font-family="ui-sans-serif, system-ui, -apple-system" font-size="14" font-weight="700" letter-spacing="3">
        ${escapeXml(scoreLabel)}
      </text>

      <text x="34" y="${isTall ? 190 : 152}" fill="#ffffff" font-family="ui-sans-serif, system-ui, -apple-system" font-size="${
        isTall ? 120 : 92
      }" font-weight="900">
        ${escapeXml(String(buildScore))}
      </text>

      <text x="${isTall ? 420 : 308}" y="${isTall ? 190 : 152}" fill="#a1a1aa" font-family="ui-sans-serif, system-ui, -apple-system" font-size="22" font-weight="600">
        / 1000
      </text>

      <g transform="translate(34 ${isTall ? 236 : 190})">
        <rect x="0" y="0" width="96" height="60" rx="16" fill="#22c55e" opacity="0.18" />
        <rect x="0" y="0" width="96" height="60" rx="16" fill="#22c55e" opacity="0.22" stroke="#22c55e" stroke-opacity="0.35"/>
        <text x="48" y="40" fill="#86efac" font-family="ui-sans-serif, system-ui, -apple-system" font-size="28" font-weight="900" text-anchor="middle">
          ${escapeXml(tier)}
        </text>
      </g>

      <text x="${isTall ? 150 : 144}" y="${isTall ? 276 : 230}" fill="#d4d4d8" font-family="ui-sans-serif, system-ui, -apple-system" font-size="18" font-weight="600" opacity="0.9">
        Identity snapshot in one link
      </text>
    </g>
  </g>

  <g transform="translate(${pad} ${h - pad + 12})">
    <text x="0" y="0" fill="#94a3b8" font-family="ui-sans-serif, system-ui, -apple-system" font-size="16" font-weight="600" opacity="0.8">
      Generated from GitHub activity • ${escapeXml(new Date().toISOString().slice(0, 10))}
    </text>
  </g>
</svg>`;

  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      ...(download ? { "Content-Disposition": `attachment; filename="devpulse-${encodeURIComponent(username)}-${platform}.svg"` } : {}),
    },
  });
}
