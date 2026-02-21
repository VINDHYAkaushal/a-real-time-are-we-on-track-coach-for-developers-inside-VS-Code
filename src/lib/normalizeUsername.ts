export function normalizeGitHubUsername(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;

  // Accept full URLs like:
  // - https://devpulse.io/username
  // - https://devpulse.io/u/username
  // - https://github.com/username
  // - username
  try {
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      const url = new URL(raw);
      const parts = url.pathname.split("/").filter(Boolean);
      if (!parts.length) return null;
      if (parts[0] === "u" && parts[1]) return sanitize(parts[1]);
      if (parts[0] === "c") return null; // company intake link
      return sanitize(parts[0]);
    }
  } catch {
    // Fall through to raw parsing.
  }

  // Remove common prefixes
  const cleaned = raw.replace(/^@/, "");
  return sanitize(cleaned);
}

function sanitize(s: string): string | null {
  const v = s.trim().replace(/[^a-zA-Z0-9-]/g, "");
  if (!v) return null;
  // GitHub usernames can't begin/end with hyphen.
  const trimmed = v.replace(/^-+/, "").replace(/-+$/, "");
  if (!trimmed) return null;
  if (trimmed.length > 39) return null;
  return trimmed;
}

