import { Client } from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const shouldUseSsl = (() => {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    return host !== "localhost" && host !== "127.0.0.1";
  } catch {
    return true;
  }
})();

const redact = (s) => s.replace(/postgres(?:ql)?:\/\/[^\s)]+/gi, "<redacted:database_url>");

const client = new Client({
  connectionString: url,
  ssl: shouldUseSsl ? { rejectUnauthorized: true } : undefined,
});

try {
  await client.connect();
  const res = await client.query("select 1 as ok");
  console.log("DB connection OK:", res.rows[0]);
  await client.end();
} catch (e) {
  const msg = e instanceof Error ? e.message : String(e);
  console.error("DB connection FAILED:", redact(msg));
  process.exit(1);
}

