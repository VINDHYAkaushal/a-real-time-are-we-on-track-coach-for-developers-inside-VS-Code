import OpenAI from "openai";
import type { RawGitHubData } from "./githubSnapshot";
import type { SubScores } from "./snapshotTypes";

export interface AIAnalysis {
  summary: string;       // 3-4 sentences, the shareable paragraph
  strengths: string[];   // 3 specific strengths with evidence
  workStyle: string;     // 1 sentence on how they work
}

/**
 * Build the prompt payload from raw GitHub data.
 * We deliberately keep tokens small — titles, structure, not full diffs.
 */
function buildPromptContext(raw: RawGitHubData, subScores: SubScores) {
  // Top 5 repos by stars
  const top5Repos = [...raw.raw_repos]
    .sort((a, b) => b.stars - a.stars)
    .slice(0, 5)
    .map((r) => {
      const structure = raw.raw_repo_structures.find((s) => s.repo === r.fullName);
      const readme = raw.raw_readme_snippets.find((s) => s.repo === r.fullName);
      return {
        name: r.name,
        description: r.description,
        language: r.language,
        stars: r.stars,
        forks: r.forks,
        topLevelFiles: structure?.topLevelFiles?.slice(0, 15),
        hasTests: structure?.hasTests,
        hasCI: structure?.hasCI,
        readmeSnippet: readme?.content?.slice(0, 400),
      };
    });

  // Recent commit messages (last 90 days)
  const commitMessages = raw.raw_commit_messages
    .slice(0, 40)
    .map((c) => `[${c.repo.split("/")[1]}] ${c.message.split("\n")[0]?.slice(0, 120)}`);

  // PR titles and bodies
  const prDescriptions = raw.raw_prs.slice(0, 15).map((p) => ({
    title: p.title,
    body: p.body?.slice(0, 200) ?? null,
    repo: p.repo,
    merged: p.merged,
  }));

  // Review comments they left on others' code
  const reviewComments = raw.raw_review_comments.slice(0, 10).map((c) => ({
    body: c.body.slice(0, 200),
    repo: c.repo,
  }));

  // Language breakdown
  const totalBytes = Object.values(raw.raw_languages).reduce((a, b) => a + b, 0) || 1;
  const languages = Object.entries(raw.raw_languages)
    .map(([name, bytes]) => ({ name, pct: Math.round((bytes / totalBytes) * 100) }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 8);

  // Commit timing patterns
  const timing = raw.raw_commit_timing;
  const peakHour = Object.entries(timing.hourDistribution ?? {})
    .sort(([, a], [, b]) => b - a)[0];
  const peakDay = Object.entries(timing.dayDistribution ?? {})
    .sort(([, a], [, b]) => b - a)[0];

  // Topics across all repos
  const allTopics = [...new Set(raw.raw_repo_metadata_extended.flatMap((e) => e.topics))];
  const forkCount = raw.raw_repo_metadata_extended.filter((e) => e.isFork).length;
  const totalRepos = raw.raw_repo_metadata_extended.length;

  return {
    repos: top5Repos,
    commitMessages,
    prDescriptions,
    reviewComments,
    languages,
    peakCodingHour: peakHour ? `${peakHour[0]}:00 UTC` : null,
    peakCodingDay: peakDay?.[0] ?? null,
    topics: allTopics.slice(0, 15),
    forkRatio: totalRepos > 0 ? `${forkCount}/${totalRepos} repos are forks` : null,
    subScores,
  };
}

const SYSTEM_PROMPT = `You are an expert engineering talent analyst. You analyze developers' actual GitHub activity — their code, commits, PRs, reviews, and patterns — to produce a sharp, accurate character analysis.

Your analysis must feel ACCURATE and SURPRISING. Generic outputs like "you are an experienced developer who contributes to open source" are failures.

A good output sounds like: "Your commit patterns show a strong bias toward correctness over shipping speed — your PRs average significantly more review cycles than typical, and your commit messages consistently document the why behind decisions, not just the what. This suggests you'd thrive in high-stakes infrastructure or platform work where correctness genuinely matters more than velocity."

Rules:
- Be specific. Reference actual repos, languages, and patterns you see in the data.
- Identify engineering BIASES — correctness vs speed, breadth vs depth, build vs buy.
- Note communication style from PR descriptions and review comments.
- Identify problem domain gravitation — systems, product, data, infra, tooling.
- Find ONE non-obvious insight the developer probably hasn't articulated themselves.
- Never be generic. Never be fawning. Be honest and incisive.
- If the data is sparse, be honest about that — say what you CAN observe rather than fabricating.

Return ONLY valid JSON matching this exact schema:
{
  "summary": "3-4 sentences. The shareable engineering character paragraph. Must feel accurate AND surprising.",
  "strengths": ["strength 1 with specific evidence", "strength 2 with specific evidence", "strength 3 with specific evidence"],
  "workStyle": "1 sentence describing how this developer works, based on commit timing, PR patterns, and collaboration signals."
}`;

export async function generateAIAnalysis(
  raw: RawGitHubData,
  subScores: SubScores,
): Promise<AIAnalysis> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set");
  }

  const context = buildPromptContext(raw, subScores);

  const openai = new OpenAI({ apiKey });

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    temperature: 0.7,
    max_tokens: 800,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Analyze this developer's GitHub activity and produce your assessment.\n\n${JSON.stringify(context, null, 2)}`,
      },
    ],
  });

  const text = response.choices[0]?.message?.content ?? "";

  try {
    const parsed = JSON.parse(text) as {
      summary?: string;
      strengths?: string[];
      workStyle?: string;
    };

    return {
      summary: parsed.summary ?? "Analysis could not be generated.",
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 3) : [],
      workStyle: parsed.workStyle ?? "",
    };
  } catch {
    // If JSON parsing fails, use the raw text as summary
    return {
      summary: text.slice(0, 600),
      strengths: [],
      workStyle: "",
    };
  }
}
