import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

type SubScores = {
  consistency: number;
  velocity: number;
  breadth: number;
  depth: number;
  community: number;
};

type Language = { name: string; pct?: number };

function snapshotToVizRow(s: {
  username: string;
  subScores: unknown;
  languageMix: unknown;
}) {
  const sub = s.subScores as SubScores;
  const langs = (s.languageMix as Language[]) ?? [];

  return {
    dev_id: s.username,
    role: "Unknown",
    skills: langs.slice(0, 4).map((l) => l.name),
    consistency: sub?.consistency ?? 0,
    velocity: sub?.velocity ?? 0,
    breadth: sub?.breadth ?? 0,
    depth: sub?.depth ?? 0,
    community: sub?.community ?? 0,
  };
}

export const dynamic = "force-dynamic";

// Usage:
//   GET /api/viz-samples?users=timothynguyen04,felix,h...
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const users = (searchParams.get("users") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (!users.length) {
    return NextResponse.json(
      {
        error: "Missing users. Pass ?users=user1,user2",
      },
      { status: 400 },
    );
  }

  const snaps = await Promise.all(
    users.map((username) =>
      prisma.snapshot.findFirst({
        where: { username },
        orderBy: { computedAt: "desc" },
      }),
    ),
  );

  const rows = snaps
    .map((s) =>
      s
        ? snapshotToVizRow({
            username: s.username,
            subScores: s.subScores,
            languageMix: s.languageMix,
          })
        : null,
    )
    .filter(Boolean);

  return NextResponse.json(rows);
}

