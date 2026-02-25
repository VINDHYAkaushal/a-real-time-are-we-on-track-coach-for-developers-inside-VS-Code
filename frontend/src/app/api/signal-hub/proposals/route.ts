import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";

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

  const rows = await prisma.signalProposal.findMany({
    orderBy: { updatedAt: "desc" },
    take,
    include: { author: { select: { username: true } } },
  });

  const proposals = rows.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    status: apiStatusToUi(p.status === "UnderReview" ? "Under Review" : p.status),
    author: p.author.username,
    upvotes: 0,
    comments: 0,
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
  if (!session?.githubLogin) return new Response("Unauthorized", { status: 401 });
  const login = session.githubLogin;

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

  let user = await prisma.user.findFirst({
    where: { username: { equals: login, mode: "insensitive" } },
    select: { id: true, username: true },
  });

  // If the DB was reset but the session cookie remains, the user row can be missing.
  // Auto-create a placeholder user so marketplace submissions still work.
  if (!user) {
    try {
      user = await prisma.user.create({
        data: {
          username: login,
          name: session.user?.name ?? null,
          email: session.user?.email ?? null,
          avatarUrl: session.user?.image ?? null,
        },
        select: { id: true, username: true },
      });
    } catch {
      // Possible race / unique constraint — re-read.
      user = await prisma.user.findFirst({
        where: { username: { equals: login, mode: "insensitive" } },
        select: { id: true, username: true },
      });
    }
  }

  if (!user) return new Response("User not found", { status: 404 });

  const created = await prisma.signalProposal.create({
    data: {
      name,
      category,
      status: "Draft",
      authorId: user.id,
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

