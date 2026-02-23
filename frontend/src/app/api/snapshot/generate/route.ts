import { getServerSession } from "next-auth/next";
import { promises as fs } from "node:fs";
import path from "node:path";

import { authOptions } from "@/auth";
import { generateSnapshotFromSelection } from "@/lib/githubSnapshot";
import { appendSnapshot } from "@/lib/snapshotStore";

export const runtime = "nodejs";

function safeEmail(v: unknown) {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return null;
  return s;
}

async function listRecentRepos(token: string) {
  const url = new URL("https://api.github.com/user/repos");
  url.searchParams.set("visibility", "all");
  url.searchParams.set("affiliation", "owner,collaborator,organization_member");
  url.searchParams.set("per_page", "100");
  url.searchParams.set("sort", "updated");
  url.searchParams.set("direction", "desc");
  url.searchParams.set("page", "1");

  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `GitHub API error (${res.status})`);
  }
  const json = (await res.json()) as Array<{ full_name?: unknown }> | unknown;
  if (!Array.isArray(json)) return [];
  return json
    .map((r) => (typeof r?.full_name === "string" ? r.full_name : null))
    .filter(Boolean) as string[];
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const token = session?.accessToken ?? null;
  if (!login || !token) return new Response("Unauthorized", { status: 401 });

  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = safeEmail(body?.email) ?? null;

  const repos = await listRecentRepos(token);
  if (!repos.length) return new Response("No repos found for this account", { status: 400 });

  // Default: use top N most recently updated repos to avoid a picker screen.
  const selected = repos.slice(0, 12);

  try {
    const snapshot = await generateSnapshotFromSelection({
      githubLogin: login,
      accessToken: token,
      repos: selected,
    });
    await appendSnapshot(snapshot);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Snapshot generation failed";
    return new Response(msg, { status: 502 });
  }

  // Also store email as a lead (optional).
  if (email) {
    try {
      const dataDir = path.resolve(process.cwd(), ".data");
      await fs.mkdir(dataDir, { recursive: true });
      await fs.appendFile(
        path.join(dataDir, "leads.jsonl"),
        `${JSON.stringify({ at: new Date().toISOString(), email })}\n`,
        "utf8",
      );
    } catch {
      // ignore
    }
  }

  return Response.json({ ok: true, profileUrl: `/${encodeURIComponent(login)}` });
}

