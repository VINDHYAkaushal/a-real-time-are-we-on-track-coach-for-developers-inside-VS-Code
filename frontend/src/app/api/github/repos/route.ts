import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";

export const runtime = "nodejs";

type RepoRow = {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description: string | null;
  updated_at: string;
};

export async function GET() {
  const session = await getServerSession(authOptions);
  const token = session?.accessToken;
  if (!token) return new Response("Unauthorized", { status: 401 });

  const repos: RepoRow[] = [];
  let page = 1;

  // Fetch up to ~300 repos (enough for a picker without hammering the API).
  while (page <= 3) {
    const url = new URL("https://api.github.com/user/repos");
    url.searchParams.set("visibility", "all");
    url.searchParams.set("affiliation", "owner,collaborator,organization_member");
    url.searchParams.set("per_page", "100");
    url.searchParams.set("sort", "updated");
    url.searchParams.set("direction", "desc");
    url.searchParams.set("page", String(page));

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return new Response(text || `GitHub API error (${res.status})`, { status: 502 });
    }

    const json = (await res.json()) as unknown;
    if (!Array.isArray(json)) break;
    for (const r of json) {
      if (!r || typeof r !== "object") continue;
      const o = r as Partial<RepoRow>;
      if (typeof o.id !== "number" || typeof o.full_name !== "string" || typeof o.html_url !== "string") continue;
      repos.push({
        id: o.id,
        name: typeof o.name === "string" ? o.name : o.full_name.split("/").pop() ?? o.full_name,
        full_name: o.full_name,
        private: Boolean(o.private),
        html_url: o.html_url,
        description: typeof o.description === "string" ? o.description : null,
        updated_at: typeof o.updated_at === "string" ? o.updated_at : new Date().toISOString(),
      });
    }
    if (json.length < 100) break;
    page += 1;
  }

  return Response.json({ repos });
}

