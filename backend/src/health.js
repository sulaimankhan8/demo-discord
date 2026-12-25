import { sql } from "drizzle-orm";
import { getXaddStats } from "./redis/messageStream/messageStream.js";
import { redis } from "./redis/index.js";
import { db } from "./db/index.js";
import { messages } from "./db/schema.js";

export async function isReady() {
  try {
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
}

export async function getHealthStatus() {
  const xaddStats = getXaddStats();

  let streamInfo = null;
  try {
    streamInfo = await redis.xinfo("STREAM", "stream:messages");
  } catch {
    // Stream may not exist yet; report it as empty.
  }

  let dbCount = null;
  try {
    const rows = await db.select({ count: sql`count(*)` }).from(messages);
    dbCount = Number(rows[0]?.count ?? 0);
  } catch {
    // DB unreachable; health still reports Redis-side stats.
  }

  return {
    status: "ok",
    timestamp: new Date().toISOString(),
    xadd: xaddStats,
    stream: {
      length: streamInfo?.[1] || 0,
      firstEntry: streamInfo?.[5] || null,
      lastEntry: streamInfo?.[7] || null,
    },
    db: {
      count: dbCount,
    },
  };
}
