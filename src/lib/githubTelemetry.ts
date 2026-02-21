import { graphql } from "@octokit/graphql";
import { z } from "zod";

const GitHubTelemetrySchema = z.object({
  user: z.object({
    login: z.string(),
    name: z.string().nullable(),
    avatarUrl: z.string(),
    url: z.string(),
    followers: z.object({ totalCount: z.number() }),
    repositories: z.object({
      nodes: z
        .array(
          z.object({
            name: z.string(),
            nameWithOwner: z.string(),
            url: z.string(),
            description: z.string().nullable(),
            stargazerCount: z.number(),
            forkCount: z.number(),
            isArchived: z.boolean(),
            isFork: z.boolean(),
            isPrivate: z.boolean(),
            diskUsage: z.number().nullable(),
            pushedAt: z.string().nullable(),
            updatedAt: z.string(),
            createdAt: z.string(),
            primaryLanguage: z.object({ name: z.string() }).nullable(),
            languages: z.object({
              edges: z.array(
                z.object({
                  size: z.number(),
                  node: z.object({ name: z.string() }),
                }),
              ),
            }),
          }),
        )
        .default([]),
    }),
    recent: z.object({
      totalCommitContributions: z.number(),
      totalPullRequestContributions: z.number(),
      totalPullRequestReviewContributions: z.number(),
      totalIssueContributions: z.number(),
      contributionCalendar: z.object({
        totalContributions: z.number(),
        weeks: z.array(
          z.object({
            contributionDays: z.array(
              z.object({
                date: z.string(),
                contributionCount: z.number(),
              }),
            ),
          }),
        ),
      }),
    }),
    year: z.object({
      totalCommitContributions: z.number(),
      totalPullRequestContributions: z.number(),
      totalPullRequestReviewContributions: z.number(),
      totalIssueContributions: z.number(),
      contributionCalendar: z.object({
        totalContributions: z.number(),
        weeks: z.array(
          z.object({
            contributionDays: z.array(
              z.object({
                date: z.string(),
                contributionCount: z.number(),
              }),
            ),
          }),
        ),
      }),
    }),
  }),
});

export type GitHubTelemetry = z.infer<typeof GitHubTelemetrySchema>;

export async function fetchGitHubTelemetry(params: {
  login: string;
  accessToken: string;
}): Promise<GitHubTelemetry> {
  const { login, accessToken } = params;
  const now = new Date();
  const to = now.toISOString();
  const fromRecent = new Date(now);
  fromRecent.setDate(fromRecent.getDate() - 90);
  const fromYear = new Date(now);
  fromYear.setDate(fromYear.getDate() - 365);

  const query = /* GraphQL */ `
    query DevPulseUser($login: String!, $fromRecent: DateTime!, $fromYear: DateTime!, $to: DateTime!) {
      user(login: $login) {
        login
        name
        avatarUrl
        url
        followers { totalCount }

        repositories(
          first: 60
          ownerAffiliations: OWNER
          orderBy: { field: PUSHED_AT, direction: DESC }
        ) {
          nodes {
            name
            nameWithOwner
            url
            description
            stargazerCount
            forkCount
            isArchived
            isFork
            isPrivate
            diskUsage
            pushedAt
            updatedAt
            createdAt
            primaryLanguage { name }
            languages(first: 8, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node { name }
              }
            }
          }
        }

        recent: contributionsCollection(from: $fromRecent, to: $to) {
          totalCommitContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalIssueContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }

        year: contributionsCollection(from: $fromYear, to: $to) {
          totalCommitContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalIssueContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
    }
  `;

  const data = await graphql(query, {
    login,
    fromRecent: fromRecent.toISOString(),
    fromYear: fromYear.toISOString(),
    to,
    headers: { authorization: `token ${accessToken}` },
  });

  const parsed = GitHubTelemetrySchema.parse(data);
  return parsed;
}

