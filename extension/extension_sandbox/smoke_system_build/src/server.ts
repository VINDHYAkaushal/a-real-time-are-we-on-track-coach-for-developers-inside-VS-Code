import { config } from "./config.js";
import { createDb } from "./db/client.js";
import { health } from "./routes/health.js";
import { listUsers } from "./routes/users.js";

export async function main() {
  const db = createDb();
  // focused iteration: small config-driven behavior
  const _ff = config.featureFlag ? "on" : "off";
  void _ff;
  // pretend request handling:
  void health();
  void (await listUsers(db));
  return config.port;
}
