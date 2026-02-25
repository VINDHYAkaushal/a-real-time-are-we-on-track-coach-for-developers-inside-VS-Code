import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { requireNotBanned } from "@/lib/admin";

export const runtime = "nodejs";

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

const CATEGORY_VALUES = [
  "Architecture",
  "Infrastructure",
  "Collaboration",
  "Documentation",
  "Refactoring",
  "Impact",
] as const;

type Category = (typeof CATEGORY_VALUES)[number];

function isCategory(v: unknown): v is Category {
  return typeof v === "string" && (CATEGORY_VALUES as readonly string[]).includes(v);
}

function apiStatusToUi(status: string): string {
  if (status === "Under Review") return "Under Review";
  return status;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const takeRaw = url.searchParams.get("take");
  const take = Math.max(1, Math.min(200, Number(takeRaw ?? "50") || 50));

  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const viewer = login
    ? await prisma.user.findFirst({
        where: { username: { equals: login, mode: "insensitive" } },
        select: { id: true },
      })
    : null;

  const select = {
    id: true,
    name: true,
    category: true,
    status: true,
    description: true,
    problemStatement: true,
    version: true,
    researchBacked: true,
    createdAt: true,
    updatedAt: true,
    author: { select: { username: true } },
    ...(viewer?.id ? { upvotes: { where: { userId: viewer.id }, select: { id: true } } } : {}),
    _count: { select: { upvotes: true, comments: true } },
  } as const;

  const rows = await prisma.signalProposal.findMany({
    orderBy: { updatedAt: "desc" },
    take,
    select,
  });

  const proposals = rows.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    status: apiStatusToUi(p.status === "UnderReview" ? "Under Review" : p.status),
    author: p.author.username,
    upvotes: p._count.upvotes,
    comments: p._count.comments,
    viewerHasUpvoted: Array.isArray((p as any).upvotes) ? (p as any).upvotes.length > 0 : false,
    description: p.description,
    problemStatement: p.problemStatement,
    version: p.version,
    researchBacked: p.researchBacked,
    createdAt: p.createdAt.toISOString().slice(0, 10),
    lastUpdated: p.updatedAt.toISOString().slice(0, 10),
  }));

  return Response.json({ ok: true, proposals }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const viewer = await requireNotBanned(session);
  if (!viewer.ok) return new Response(viewer.message, { status: viewer.status });
  const login = viewer.login;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = isNonEmptyString(body.name) ? body.name.trim().slice(0, 120) : "";
  const category = isCategory(body.category) ? body.category : null;
  const description = isNonEmptyString(body.description) ? body.description.trim().slice(0, 1200) : "";
  const problemStatement = isNonEmptyString(body.problemStatement) ? body.problemStatement.trim().slice(0, 1200) : "";
  const researchBacked = typeof body.researchBacked === "boolean" ? body.researchBacked : false;

  if (!name) return new Response("Missing name", { status: 400 });
  if (!category) return new Response("Missing category", { status: 400 });
  if (!description) return new Response("Missing description", { status: 400 });
  if (!problemStatement) return new Response("Missing problemStatement", { status: 400 });

  const userId = viewer.userId;

  const created = await prisma.signalProposal.create({
    data: {
      name,
      category,
      status: "Draft",
      authorId: userId,
      description,
      problemStatement,
      version: "v0.1",
      researchBacked,
    },
    include: { author: { select: { username: true } } },
  });

  return Response.json(
    {
      ok: true,
      proposal: {
        id: created.id,
        name: created.name,
        category: created.category,
        status: "Draft",
        author: created.author.username,
        upvotes: 0,
        comments: 0,
        viewerHasUpvoted: false,
        description: created.description,
        problemStatement: created.problemStatement,
        version: created.version,
        researchBacked: created.researchBacked,
        createdAt: created.createdAt.toISOString().slice(0, 10),
        lastUpdated: created.updatedAt.toISOString().slice(0, 10),
      },
    },
    { status: 201 },
  );
}

