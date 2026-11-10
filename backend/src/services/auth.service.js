import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { eq } from "drizzle-orm";

export async function loginOrCreate(username) {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.username, username));

  if (existing.length > 0) {
    return existing[0];
  }

  // Two concurrent logins with the same new name can race; the unique index
  // on username makes one insert a no-op, so re-select in that case.
  const [user] = await db
    .insert(users)
    .values({ username })
    .onConflictDoNothing()
    .returning();

  if (user) return user;

  const [winner] = await db
    .select()
    .from(users)
    .where(eq(users.username, username));

  return winner;
}
