import { read, write } from "./_fs.mjs";

// Focused clean iteration across config + server + one route.
const cfg = read("src/config.ts") ?? "";
if (!cfg.includes("audit:")) {
  write(
    "src/config.ts",
    cfg
      .replace(
        "sessions: boolean;\n  };",
        "sessions: boolean;\n    audit: boolean;\n  };",
      )
      .replace(
        "sessions: true,",
        "sessions: true,\n    audit: true,",
      ),
  );
}

const health = read("src/routes/health.ts") ?? "";
if (!health.includes("version:")) {
  write(
    "src/routes/health.ts",
    health.replace(
      "return { ok: true, env: cfg.env, ts: Date.now() };",
      "return { ok: true, env: cfg.env, version: 1, ts: Date.now() };",
    ),
  );
}

const server = read("src/server.ts") ?? "";
if (!server.includes("audit")) {
  write(
    "src/server.ts",
    server.replace(
      "  return { port: config.port };",
      "  const _audit = config.flags.audit ? \"on\" : \"off\";\n  void _audit;\n  return { port: config.port };",
    ),
  );
}

console.log("[smoke_greenfield] iterate: focused edits (config + health + server)");

