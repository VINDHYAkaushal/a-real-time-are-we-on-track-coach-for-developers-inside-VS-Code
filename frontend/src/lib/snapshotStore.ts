export * from "../../../backend/src/lib/snapshotStore";

import { promises as fs } from "node:fs";
import path from "node:path";

import type { Snapshot } from "@/lib/snapshotTypes";

function dataDir() {
  return path.join(process.cwd(), ".data");
}

function snapshotsDir() {
  return path.join(dataDir(), "snapshots");
}

function userDir(login: string) {
  return path.join(snapshotsDir(), login.toLowerCase());
}

function historyFile(login: string) {
  return path.join(userDir(login), "history.jsonl");
}

export async function appendSnapshot(snapshot: Snapshot) {
  const dir = userDir(snapshot.githubLogin);
  await fs.mkdir(dir, { recursive: true });
  await fs.appendFile(historyFile(snapshot.githubLogin), `${JSON.stringify(snapshot)}\n`, "utf8");
}

export async function readSnapshotHistory(login: string, take = 10): Promise<Snapshot[]> {
  try {
    const raw = await fs.readFile(historyFile(login), "utf8");
    const lines = raw.split("\n").filter(Boolean);
    const recent = lines.slice(-take);
    const parsed: Snapshot[] = [];
    for (const line of recent) {
      try {
        const obj = JSON.parse(line) as Snapshot;
        if (obj && typeof obj.githubLogin === "string") parsed.push(obj);
      } catch {
        // ignore malformed line
      }
    }
    return parsed;
  } catch {
    return [];
  }
}

export async function readLatestSnapshot(login: string): Promise<Snapshot | null> {
  const history = await readSnapshotHistory(login, 1);
  return history[0] ?? null;
}

