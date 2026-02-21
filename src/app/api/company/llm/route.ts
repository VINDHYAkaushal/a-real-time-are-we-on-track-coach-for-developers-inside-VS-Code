import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type LlmRequest = { question?: unknown };

function summarizeFallback(params: {
  question: string;
  stages: Record<string, number>;
  topLanguages: { name: string; count: number }[];
  avgBuildScore: number | null;
  topCandidates: { username: string; buildScore: number }[];
}) {
  const lines: string[] = [];
  lines.push(`Question: ${params.question}`);
  if (params.avgBuildScore !== null) lines.push(`Avg BuildScore (with snapshots): ${params.avgBuildScore}`);
  lines.push(
    `Stages: ${Object.entries(params.stages)
      .map(([k, v]) => `${k}=${v}`)
      .join(", ")}`,
  );
  if (params.topLanguages.length) {
    lines.push(`Top languages: ${params.topLanguages.slice(0, 6).map((x) => `${x.name}(${x.count})`).join(", ")}`);
  }
  if (params.topCandidates.length) {
    lines.push(`Top candidates by BuildScore: ${params.topCandidates.slice(0, 8).map((c) => `${c.username}(${c.buildScore})`).join(", ")}`);
  }
  lines.push("");
  lines.push("Tip: Use stage filters + BuildScore/subscores to triage quickly; snapshots are verified GitHub telemetry.");
  return lines.join("\n");
}

export async function POST(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) return NextResponse.json({ error: "No company workspace" }, { status: 403 });

  const body = (await req.json().catch(() => null)) as LlmRequest | null;
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, 500) : "";
  if (!question) return NextResponse.json({ error: "Missing question" }, { status: 400 });

  const candidates = await prisma.candidate.findMany({
    where: { companyId: membership.companyId },
    include: { latestSnapshot: true },
    take: 2000,
  });

  const stages: Record<string, number> = {};
  const langCounts = new Map<string, number>();
  const scored: { username: string; buildScore: number }[] = [];
  let scoredCount = 0;
  let scoreSum = 0;

  for (const c of candidates) {
    stages[c.stage] = (stages[c.stage] ?? 0) + 1;
    const snap = c.latestSnapshot;
    if (!snap) continue;
    scoredCount += 1;
    scoreSum += snap.buildScore;
    scored.push({ username: c.username, buildScore: snap.buildScore });

    const mix = snap.languageMix as unknown;
    if (Array.isArray(mix)) {
      for (const lang of (mix as { name?: unknown }[]).slice(0, 3)) {
        if (typeof lang?.name === "string" && lang.name) {
          langCounts.set(lang.name, (langCounts.get(lang.name) ?? 0) + 1);
        }
      }
    }
  }

  const topLanguages = Array.from(langCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const avgBuildScore = scoredCount ? Math.round(scoreSum / scoredCount) : null;
  const topCandidates = scored.sort((a, b) => b.buildScore - a.buildScore).slice(0, 25);

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      ok: true,
      answer: summarizeFallback({ question, stages, topLanguages, avgBuildScore, topCandidates }),
      llm: "disabled",
    });
  }

  const payload = {
    model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "You are a recruiting analyst. Only use the provided JSON. Be concise and specific. Provide 5-8 bullets max, plus 2 suggested filters to narrow the pool.",
      },
      {
        role: "user",
        content: JSON.stringify(
          {
            question,
            stages,
            totals: { candidates: candidates.length, withSnapshot: scoredCount, avgBuildScore },
            topLanguages,
            topCandidates,
          },
          null,
          2,
        ),
      },
    ],
    temperature: 0.2,
  };

  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  }).catch(() => null);

  if (!resp || !resp.ok) {
    return NextResponse.json({
      ok: true,
      answer: summarizeFallback({ question, stages, topLanguages, avgBuildScore, topCandidates }),
      llm: "error",
    });
  }

  type ChatCompletionResponse = {
    choices?: { message?: { content?: string } }[];
  };

  const json = (await resp.json().catch(() => null)) as ChatCompletionResponse | null;
  const content = json?.choices?.[0]?.message?.content ?? null;
  const answer = content ?? summarizeFallback({ question, stages, topLanguages, avgBuildScore, topCandidates });

  return NextResponse.json({ ok: true, answer, llm: "openai" });
}

