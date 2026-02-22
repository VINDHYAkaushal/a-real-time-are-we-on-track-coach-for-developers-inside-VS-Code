import { graphql } from "@octokit/graphql";

import type { PullRequestEvent } from "@/lib/githubBehavior";

type SearchPRNode = {
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  repository: {
    nameWithOwner: string;
    owner: { login: string };
  };
};

type SearchResponse = {
  search: {
    issueCount: number;
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: (SearchPRNode | null)[];
  };
};

export async function fetchAuthoredPullRequests(params: {
  login: string;
  accessToken: string;
  createdSinceISO: string; // e.g. 2025-02-22T00:00:00.000Z
  maxItems?: number;
}): Promise<PullRequestEvent[]> {
  const { login, accessToken, createdSinceISO } = params;
  const maxItems = params.maxItems ?? 250;

  // GitHub search syntax accepts ISO date or YYYY-MM-DD. Use YYYY-MM-DD to be safe.
  const since = createdSinceISO.slice(0, 10);
  const queryString = `is:pr author:${login} created:>=${since}`;

  const query = /* GraphQL */ `
    query SearchAuthoredPRs($q: String!, $after: String) {
      search(query: $q, type: ISSUE, first: 100, after: $after) {
        issueCount
        pageInfo { hasNextPage endCursor }
        nodes {
          ... on PullRequest {
            createdAt
            mergedAt
            closedAt
            repository {
              nameWithOwner
              owner { login }
            }
          }
        }
      }
    }
  `;

  const out: PullRequestEvent[] = [];
  let after: string | null = null;

  while (out.length < maxItems) {
    const data: SearchResponse = (await graphql(query, {
      q: queryString,
      after,
      headers: { authorization: `token ${accessToken}` },
    })) as SearchResponse;

    const nodes = data.search.nodes ?? [];
    for (const n of nodes) {
      if (!n) continue;
      out.push({
        createdAt: n.createdAt,
        mergedAt: n.mergedAt,
        closedAt: n.closedAt,
        repoOwnerLogin: n.repository.owner.login,
        repoNameWithOwner: n.repository.nameWithOwner,
      });
      if (out.length >= maxItems) break;
    }

    if (!data.search.pageInfo.hasNextPage) break;
    after = data.search.pageInfo.endCursor;
    if (!after) break;
  }

  return out;
}

