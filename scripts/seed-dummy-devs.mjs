import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

function normalizeDatabaseUrl(input) {
  if (!input) return input;
  try {
    const u = new URL(input);
    const sslmode = u.searchParams.get("sslmode");
    if (sslmode && ["prefer", "require", "verify-ca"].includes(sslmode)) {
      u.searchParams.set("sslmode", "verify-full");
      return u.toString();
    }
    return input;
  } catch {
    return input;
  }
}

const adapter = new PrismaPg({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL),
});

const prisma = new PrismaClient({ adapter });

function argValue(name) {
  const idx = process.argv.findIndex((a) => a === `--${name}`);
  if (idx === -1) return null;
  return process.argv[idx + 1] ?? null;
}

function nowIso() {
  return new Date().toISOString();
}

function json(value) {
  return JSON.stringify(value, null, 2);
}

async function main() {
  const companySlug = argValue("companySlug") ?? process.env.COMPANY_SLUG ?? null;

  const company = await (async () => {
    if (companySlug) {
      return await prisma.company.findUnique({ where: { slug: companySlug } });
    }
    return await prisma.company.findFirst({ orderBy: { createdAt: "asc" } });
  })();

  if (!company) {
    console.error("[seed-dummy-devs] No company found. Create a recruiter workspace first.");
    process.exit(1);
  }

  const sampleInbox = await prisma.resumeInboxItem.findFirst({
    where: { companyId: company.id },
    orderBy: { createdAt: "desc" },
  });

  const githubLogins = [
    { login: "octocat", displayName: "Octo Cat", privateShared: false },
    { login: "torvalds", displayName: "Linus Torvalds", privateShared: true },
    { login: "gaearon", displayName: "Dan Abramov", privateShared: false },
    { login: "sindresorhus", displayName: "Sindre Sorhus", privateShared: true },
    { login: "karpathy", displayName: "Andrej Karpathy", privateShared: false },
  ];

  const createdCandidates = [];
  for (const dev of githubLogins) {
    const username = dev.login;
    const email = `demo+${username}@devpulse.local`;

    const user = await prisma.user.upsert({
      where: { email },
      update: { name: dev.displayName, githubLogin: username },
      create: { email, name: dev.displayName, githubLogin: username },
    });

    const snapshot = await prisma.snapshot.create({
      data: {
        userId: user.id,
        username,
        computedAt: new Date(),
        buildScore: 780,
        subScores: { consistency: 0.78, velocity: 0.72, breadth: 0.66, depth: 0.61, community: 0.55 },
        metrics: { profile: { login: username, name: dev.displayName }, demoSeededAt: nowIso() },
        languageMix: { seeded: true, top: [{ name: "TypeScript", pct: 45 }, { name: "Python", pct: 25 }, { name: "Go", pct: 15 }, { name: "Other", pct: 15 }] },
        topArtifacts: [],
        calendar: { seeded: true },
        version: 1,
      },
    });

    const tags = dev.privateShared ? { sharePrivateAggregate: true } : { sharePrivateAggregate: false };

    const candidate = await prisma.candidate.upsert({
      where: { companyId_username: { companyId: company.id, username } },
      update: { latestSnapshotId: snapshot.id, tags, notes: dev.privateShared ? "Private aggregate shared (demo)" : null },
      create: {
        companyId: company.id,
        username,
        stage: "inbox",
        source: "seed:dummy",
        tags,
        latestSnapshotId: snapshot.id,
        notes: dev.privateShared ? "Private aggregate shared (demo)" : null,
      },
    });

    createdCandidates.push({ username: candidate.username, snapshotId: snapshot.id, privateShared: dev.privateShared });
  }

  const createdInboxItems = [];
  const inboxSeeds = [
    { displayName: "Ahmad Ali", githubLogin: null, email: "ahmad.demo@devpulse.local", skills: ["javascript", "node", "aws"], privateShared: false },
    { displayName: "Priya Sharma", githubLogin: "octocat", email: "priya.demo@devpulse.local", skills: ["react", "typescript", "postgres"], privateShared: false },
    { displayName: "Miguel Santos", githubLogin: "karpathy", email: "miguel.demo@devpulse.local", skills: ["python", "ml", "cuda"], privateShared: true },
  ];

  for (const seed of inboxSeeds) {
    if (!sampleInbox) break;
    const item = await prisma.resumeInboxItem.create({
      data: {
        companyId: company.id,
        status: "inbox",
        blobPathname: sampleInbox.blobPathname,
        blobUrl: sampleInbox.blobUrl,
        blobDownloadUrl: sampleInbox.blobDownloadUrl,
        originalFilename: sampleInbox.originalFilename,
        contentType: sampleInbox.contentType,
        sizeBytes: sampleInbox.sizeBytes,
        displayName: seed.displayName,
        githubLogin: seed.githubLogin,
        email: seed.email,
        note: seed.privateShared ? "Candidate opted into private aggregate sharing (demo)" : null,
        detected: {
          githubLogin: seed.githubLogin ?? undefined,
          emails: [seed.email],
          skills: seed.skills,
          sharePrivateAggregate: seed.privateShared,
        },
        extractedText: sampleInbox.extractedText ?? undefined,
      },
    });
    createdInboxItems.push({ id: item.id, displayName: seed.displayName, githubLogin: seed.githubLogin });
  }

  console.log("[seed-dummy-devs] Seed complete.");
  console.log("Company:", company.slug, company.id);
  console.log("Candidates:", json(createdCandidates));
  if (!sampleInbox) {
    console.log("ResumeInbox: skipped (no existing inbox item to clone blob from). Upload one resume first, then rerun.");
  } else {
    console.log("ResumeInbox items:", json(createdInboxItems));
  }
}

await main()
  .catch((e) => {
    console.error("[seed-dummy-devs] FAILED:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

