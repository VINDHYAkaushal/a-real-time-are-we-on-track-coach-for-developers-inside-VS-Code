export type Item = {
  id: string;
  title: string;
  state: "todo" | "doing" | "done";
  createdAtMs: number;
  updatedAtMs: number;
};

export type Summary = {
  total: number;
  byState: Record<Item["state"], number>;
};

function stableId(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return "i_" + (h >>> 0).toString(16).padStart(8, "0");
}

export function demoSession(n = 12): { items: Item[]; summary: Summary } {
  const now = Date.now();
  const items: Item[] = [];
  for (let i = 0; i < n; i++) {
    const title = `Work item ${i + 1}: tighten signal quality`;
    const id = stableId(title);
    const state: Item["state"] = i % 7 === 0 ? "done" : i % 3 === 0 ? "doing" : "todo";
    items.push({
      id,
      title,
      state,
      createdAtMs: now - i * 5000,
      updatedAtMs: now - i * 1200,
    });
  }

  const byState: Summary["byState"] = { todo: 0, doing: 0, done: 0 };
  for (const it of items) byState[it.state] += 1;

  return { items, summary: { total: items.length, byState } };
}

