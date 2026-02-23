import type { SubScores } from "@/lib/identityMock";

function n(score: number): number {
  return typeof score === "number" && Number.isFinite(score) ? score : 0;
}

export function getArchetype(sub: SubScores): { label: string; blurb: string } {
  const c = n(sub.consistency);
  const v = n(sub.velocity);
  const b = n(sub.breadth);
  const d = n(sub.depth);
  const co = n(sub.community);

  const ordered = [
    { k: "consistency" as const, v: c },
    { k: "velocity" as const, v },
    { k: "breadth" as const, v: b },
    { k: "depth" as const, v: d },
    { k: "community" as const, v: co },
  ].sort((x, y) => y.v - x.v);

  const top = ordered[0];
  const second = ordered[1];
  const avg = (c + v + b + d + co) / 5;
  const balanced = top && second ? top.v - second.v <= 7 : false;

  if (d >= 75 && c >= 70) {
    return {
      label: "The Craftsman",
      blurb: "Deep work plus repeatability—your strongest signal is durable systems that compound over time.",
    };
  }

  if (balanced && avg >= 62) {
    return {
      label: "The Balanced Builder",
      blurb: "You’re hard to box in—steady output, solid depth, and enough range to adapt to new domains quickly.",
    };
  }

  switch (top?.k ?? "consistency") {
    case "consistency":
      return { label: "The Metronome", blurb: "You win with cadence—small, frequent progress that compounds." };
    case "velocity":
      return { label: "The Sprinter", blurb: "You ship fast and iterate—your edge is momentum and tight loops." };
    case "breadth":
      return { label: "The Polyglot", blurb: "You explore widely—your advantage is connecting stacks and ideas." };
    case "depth":
      return { label: "The Specialist", blurb: "You go deep—high-leverage expertise and clean implementation." };
    case "community":
      return { label: "The Connector", blurb: "You multiply impact—reviews, collaboration, and shared context." };
  }
}

export function getSkillMirror(sub: SubScores): { title: string; message: string } {
  const entries: Array<[keyof SubScores, number]> = [
    ["consistency", n(sub.consistency)],
    ["velocity", n(sub.velocity)],
    ["breadth", n(sub.breadth)],
    ["depth", n(sub.depth)],
    ["community", n(sub.community)],
  ];
  entries.sort((a, b) => a[1] - b[1]);
  const weakest = entries[0]?.[0] ?? "consistency";

  switch (weakest) {
    case "consistency":
      return {
        title: "Skill Mirror · Consistency",
        message: "Pick a tiny daily commit ritual (10–15 min). Streaks are a feature—make showing up automatic.",
      };
    case "velocity":
      return {
        title: "Skill Mirror · Velocity",
        message: "Run shorter loops: smaller PRs, faster merges, and a weekly shipping deadline. Momentum is trainable.",
      };
    case "breadth":
      return {
        title: "Skill Mirror · Breadth",
        message: "Add one adjacent domain in small doses—infra, data, or design systems—2–3 focused sessions this week.",
      };
    case "depth":
      return {
        title: "Skill Mirror · Depth",
        message: "Choose one area and go deeper: profiling, testing, architecture notes, or reading a core library’s source.",
      };
    case "community":
      return {
        title: "Skill Mirror · Community",
        message: "Make impact legible: review 2 PRs/week, leave crisp notes, or write one short “what I learned” post.",
      };
  }
}

