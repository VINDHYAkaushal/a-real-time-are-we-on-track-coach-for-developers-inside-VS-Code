import { read, write } from "./_fs.mjs";

// Small coherent refactor across multiple files: rename flags.sessions -> flags.enableSessions
const cfg = read("src/config.ts") ?? "";
if (cfg.includes("sessions: boolean") && !cfg.includes("enableSessions: boolean")) {
  write(
    "src/config.ts",
    cfg
      .replace("sessions: boolean;", "enableSessions: boolean;")
      .replace("sessions: true,", "enableSessions: true,"),
  );
}

const server = read("src/server.ts") ?? "";
if (server.includes("config.flags.sessions") && !server.includes("config.flags.enableSessions")) {
  write("src/server.ts", server.replaceAll("config.flags.sessions", "config.flags.enableSessions"));
}

console.log("[smoke_greenfield] refactor: renamed flags.sessions -> flags.enableSessions");

