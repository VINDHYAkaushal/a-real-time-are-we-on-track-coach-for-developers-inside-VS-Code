/* eslint-disable no-console */
const path = require("path");

// Load env the same way Next does (root .env plus frontend/.env)
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env"), override: false });

const { PrismaClient } = require("@prisma/client");

function nowIso() {
  return new Date().toISOString();
}

function uniq(arr) {
  return Array.from(new Set(arr));
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL not set. Ensure frontend/.env or root .env has DATABASE_URL.");
  }

  const prisma = new PrismaClient();

  const dummyUsernames = [
    "dummy_1",
    "dummy_2",
    "dummy_3",
    "dummy_4",
    "dummy_5",
    "spammer_1",
    "spammer_2",
    "test_user",
  ];

  const t = Date.now();
  const usersToCreate = dummyUsernames.map((username, idx) => ({
    username,
    name: username.replace("_", " ").toUpperCase(),
    email: `${username}@example.com`,
    avatarUrl: null,
    role: "USER",
    createdAt: new Date(t - idx * 60_000),
  }));

  const userRes = await prisma.user.createMany({ data: usersToCreate, skipDuplicates: true });

  const users = await prisma.user.findMany({
    where: { username: { in: dummyUsernames } },
    select: { id: true, username: true },
  });
  const byUsername = new Map(users.map((u) => [u.username, u.id]));

  const proposalSpecs = [
    { username: "dummy_1", name: "__seed_dummy__ Proposal: test coverage trajectory" },
    { username: "dummy_2", name: "__seed_dummy__ Proposal: review loop compression" },
    { username: "spammer_1", name: "__seed_dummy__ Proposal: spammy growth hack" },
  ];

  const proposalNames = proposalSpecs.map((p) => p.name);
  const existingProposals = await prisma.signalProposal.findMany({
    where: { name: { in: proposalNames } },
    select: { id: true, name: true },
  });
  const existingNames = new Set(existingProposals.map((p) => p.name));

  const proposalsToCreate = proposalSpecs
    .filter((p) => !existingNames.has(p.name))
    .map((p) => ({
      name: p.name,
      category: "Architecture",
      status: "Draft",
      authorId: byUsername.get(p.username),
      description: `Seed proposal by ${p.username} (${nowIso()}).`,
      problemStatement: "Used to test admin delete + ban enforcement.",
      version: "v0.1",
      researchBacked: false,
    }))
    .filter((p) => !!p.authorId);

  const proposalRes = proposalsToCreate.length
    ? await prisma.signalProposal.createMany({ data: proposalsToCreate })
    : { count: 0 };

  const proposals = await prisma.signalProposal.findMany({
    where: { name: { in: proposalNames } },
    select: { id: true, name: true, authorId: true },
  });
  const proposalByName = new Map(proposals.map((p) => [p.name, p.id]));

  // Comments (ok if they duplicate a bit; these are for testing)
  const commentSpecs = [
    { by: "dummy_3", on: "__seed_dummy__ Proposal: test coverage trajectory", body: "Looks good — add an API surface." },
    { by: "dummy_4", on: "__seed_dummy__ Proposal: review loop compression", body: "Can you share acceptance criteria?" },
    { by: "spammer_2", on: "__seed_dummy__ Proposal: spammy growth hack", body: "BUY NOW!!!" },
  ];

  const commentsToCreate = commentSpecs
    .map((c) => ({
      proposalId: proposalByName.get(c.on),
      userId: byUsername.get(c.by),
      body: `__seed_dummy__ ${c.body} (${nowIso()})`,
    }))
    .filter((c) => !!c.proposalId && !!c.userId);

  const commentRes = commentsToCreate.length
    ? await prisma.signalProposalComment.createMany({ data: commentsToCreate })
    : { count: 0 };

  // Upvotes (skipDuplicates uses the unique(proposalId,userId))
  const upvotePairs = [
    { by: "dummy_5", on: "__seed_dummy__ Proposal: test coverage trajectory" },
    { by: "dummy_3", on: "__seed_dummy__ Proposal: review loop compression" },
    { by: "spammer_2", on: "__seed_dummy__ Proposal: spammy growth hack" },
  ];

  const upvotesToCreate = upvotePairs
    .map((u) => ({
      proposalId: proposalByName.get(u.on),
      userId: byUsername.get(u.by),
    }))
    .filter((u) => !!u.proposalId && !!u.userId);

  const upvoteRes = upvotesToCreate.length
    ? await prisma.signalProposalUpvote.createMany({ data: upvotesToCreate, skipDuplicates: true })
    : { count: 0 };

  const createdUsernames = users.map((u) => u.username);

  console.log(
    JSON.stringify(
      {
        ok: true,
        created: {
          users: userRes.count,
          proposals: proposalRes.count,
          comments: commentRes.count,
          upvotes: upvoteRes.count,
        },
        presentUsers: uniq(createdUsernames).sort(),
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

