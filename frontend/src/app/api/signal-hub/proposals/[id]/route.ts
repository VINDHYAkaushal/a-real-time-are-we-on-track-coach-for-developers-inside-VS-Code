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

function statusToUi(status: string): string {
  return status === "UnderReview" ? "Under Review" : status;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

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

  const row = await prisma.signalProposal.findUnique({
    where: { id },
    select,
  });

  if (!row) return new Response("Not found", { status: 404 });

  return Response.json(
    {
      ok: true,
      proposal: {
        id: row.id,
        name: row.name,
        category: row.category,
        status: statusToUi(row.status),
        author: row.author.username,
        upvotes: row._count.upvotes,
        comments: row._count.comments,
        viewerHasUpvoted: Array.isArray((row as any).upvotes) ? (row as any).upvotes.length > 0 : false,
        description: row.description,
        problemStatement: row.problemStatement,
        version: row.version,
        researchBacked: row.researchBacked,
        createdAt: row.createdAt.toISOString().slice(0, 10),
        lastUpdated: row.updatedAt.toISOString().slice(0, 10),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const viewer = await requireNotBanned(session);
  if (!viewer.ok) return new Response(viewer.message, { status: viewer.status });
  const login = viewer.login;

  const { id } = await params;

  const user = await prisma.user.findFirst({
    where: { username: { equals: login, mode: "insensitive" } },
    select: { id: true },
  });
  if (!user) return new Response("User not found", { status: 404 });

  const existing = await prisma.signalProposal.findUnique({
    where: { id },
    select: { authorId: true, status: true },
  });
  if (!existing) return new Response("Not found", { status: 404 });
  if (existing.authorId !== user.id) return new Response("Forbidden", { status: 403 });
  if (existing.status !== "Draft") return new Response("Only Draft proposals can be edited", { status: 400 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = isNonEmptyString(body.name) ? body.name.trim().slice(0, 120) : null;
  const category = isCategory(body.category) ? body.category : null;
  const description = isNonEmptyString(body.description) ? body.description.trim().slice(0, 1200) : null;
  const problemStatement = isNonEmptyString(body.problemStatement) ? body.problemStatement.trim().slice(0, 1200) : null;
  const researchBacked = typeof body.researchBacked === "boolean" ? body.researchBacked : null;

  const updated = await prisma.signalProposal.update({
    where: { id },
    data: {
      ...(name !== null ? { name } : {}),
      ...(category !== null ? { category } : {}),
      ...(description !== null ? { description } : {}),
      ...(problemStatement !== null ? { problemStatement } : {}),
      ...(researchBacked !== null ? { researchBacked } : {}),
    },
    select: {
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
      upvotes: { where: { userId: user.id }, select: { id: true } },
      _count: { select: { upvotes: true, comments: true } },
    },
  });

  return Response.json({
    ok: true,
    proposal: {
      id: updated.id,
      name: updated.name,
      category: updated.category,
      status: statusToUi(updated.status),
      author: updated.author.username,
      upvotes: updated._count.upvotes,
      comments: updated._count.comments,
      viewerHasUpvoted: (updated as any).upvotes.length > 0,
      description: updated.description,
      problemStatement: updated.problemStatement,
      version: updated.version,
      researchBacked: updated.researchBacked,
      createdAt: updated.createdAt.toISOString().slice(0, 10),
      lastUpdated: updated.updatedAt.toISOString().slice(0, 10),
    },
  });
}

