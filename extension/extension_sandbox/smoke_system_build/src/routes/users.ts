import type { Db } from "../db/client.js";
import type { User } from "../domain/user.js";

export async function listUsers(db: Db): Promise<User[]> {
  const _rows = await db.query("select * from users limit 10");
  return [];
}
