import { read, write } from "./_fs.mjs";

// Focused, clean edit across a couple of core files.
const cfg = read("src/config.ts") ?? "";
if (!cfg.includes("featureFlag")) {
  write(
    "src/config.ts",
    cfg.replace(
      "env: \"dev\" | \"prod\";\n};",
      "env: \"dev\" | \"prod\";\n  featureFlag: boolean;\n};",
    ).replace(
      "env: \"dev\",",
      "env: \"dev\",\n  featureFlag: true,",
    ),
  );
}

const server = read("src/server.ts") ?? "";
if (!server.includes("featureFlag")) {
  const base =
    server.trim().length > 0
      ? server
      : `import { config } from "./config.js";\nimport { createDb } from "./db/client.js";\n\nexport async function main() {\n  const db = createDb();\n  void db;\n  return config.port;\n}\n`;
  write(
    "src/server.ts",
    base.replace(
      "  const db = createDb();",
      "  const db = createDb();\n  // focused iteration: small config-driven behavior\n  const _ff = config.featureFlag ? \"on\" : \"off\";\n  void _ff;",
    ),
  );
}

console.log("[smoke_system_build] iterate: focused clean edits (config + server)");

