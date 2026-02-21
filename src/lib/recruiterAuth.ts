import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function requireUserId() {
  const session = await getServerSession(authOptions);
  const userId = (session as unknown as { user?: { id?: string } })?.user?.id;
  // NextAuth + Prisma adapter doesn't always expose id on session by default.
  // We rely on JWT sub as a fallback via server-side token in API routes.
  return { session, userId };
}

export async function getMyCompany(params: { userId: string }) {
  const membership = await prisma.companyMember.findFirst({
    where: { userId: params.userId },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });
  return membership;
}

