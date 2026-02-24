import { prisma } from "./db";

const FRESHNESS_HOURS = 24;

/** Look up the internal user UUID from their GitHub username. */
export async function getUserIdByLogin(login: string): Promise<string | null> {
  const user = await prisma.user.findFirst({
    where: { username: { equals: login, mode: "insensitive" } },
    select: { id: true },
  });
  return user?.id ?? null;
}

/** Returns true if the user's github_data was ingested less than 24 hours ago. */
export async function isDataFresh(userId: string): Promise<boolean> {
  const row = await prisma.gitHubData.findUnique({
    where: { userId },
    select: { ingestedAt: true },
  });

  if (!row?.ingestedAt) return false;

  const ingestedAt = row.ingestedAt;
  const ageMs = Date.now() - ingestedAt.getTime();
  return ageMs < FRESHNESS_HOURS * 60 * 60 * 1000;
}
