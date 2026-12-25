import { redis } from "../redis/index.js";
import { db } from "../db/index.js";
import { messageReactionCounts, messageReactions } from "../db/schema.js";
import { sql } from "drizzle-orm";

const STREAM = "stream:reactions";
const GROUP = "reaction-consumers";
// A fixed name lets a restarted worker pick up the entries it had read but not saved.
const CONSUMER = process.env.WORKER_NAME || `reaction-worker-${process.pid}`;

// Waiting for new entries holds up a connection, so it gets its own. On the shared one, every
// confirmation would wait until the next entry arrives or the wait runs out.
const reader = redis.duplicate();
reader.on("error", (err) => console.error("[Reader]", err.message));

/* ---------------- CONFIG ---------------- */
const BATCH_SIZE = 500;
const FLUSH_INTERVAL = 100;
const MAX_CONCURRENT_FLUSHES = 1;

/* ---------------- METRICS ---------------- */
let totalProcessed = 0;
let totalFlushes = 0;

/* ---------------- STATE ---------------- */
const buffer = [];
let flushSemaphore = 0;
let failedFlushes = 0;
let retryAt = 0;

function parseFields(fields) {
  const obj = {};
  for (let i = 0; i < fields.length; i += 2) {
    obj[fields[i]] = fields[i + 1];
  }
  return obj;
}

/* ---------------- STREAM SETUP ---------------- */
async function setupGroup() {
  try {
    await redis.xgroup("CREATE", STREAM, GROUP, "0", "MKSTREAM");
    console.log(`[Reaction Worker] Consumer group "${GROUP}" created on "${STREAM}".`);
  } catch (err) {
    if (err.message.includes("BUSYGROUP")) {
      console.log(`[Reaction Worker] Consumer group "${GROUP}" already exists.`);
    } else {
      console.error(`[Reaction Worker] Setup error:`, err);
    }
  }
}

/* ---------------- FLUSH BATCH TO DB ---------------- */
async function flushReactions() {
  if (flushSemaphore >= MAX_CONCURRENT_FLUSHES) return;
  if (buffer.length === 0) return;
  if (Date.now() < retryAt) return;

  flushSemaphore++;
  let batch = [];

  try {
    batch = buffer.splice(0, BATCH_SIZE);
    const streamIds = batch.map((item) => item.streamId);

    // 1. In-memory collapse deltas: key -> delta
    const deltaMap = new Map(); // "snowflake:emoji" -> delta
    const auditRows = [];

    for (const item of batch) {
      if (!item.snowflake || !item.emoji) continue;

      const key = `${item.snowflake}:${item.emoji}`;
      const isAdded = item.action === "ADDED";
      const delta = isAdded ? 1 : -1;

      const current = deltaMap.get(key) || 0;
      deltaMap.set(key, current + delta);

      auditRows.push({
        messageSnowflake: item.snowflake,
        userId: item.userId || "anonymous",
        emojiCode: item.emoji,
        action: item.action,
        createdAt: item.timestamp ? new Date(Number(item.timestamp)) : new Date(),
      });
    }

    // 2-3. Counts and audit trail in one transaction, so a retry can't count twice
    await db.transaction(async (tx) => {
      // Bulk UPSERT counts into PostgreSQL
      for (const [key, delta] of deltaMap.entries()) {
        if (delta === 0) continue;
        const [snowflake, emoji] = key.split(":");

        await tx
          .insert(messageReactionCounts)
          .values({
            messageSnowflake: snowflake,
            emojiCode: emoji,
            count: Math.max(0, delta),
          })
          .onConflictDoUpdate({
            target: [
              messageReactionCounts.messageSnowflake,
              messageReactionCounts.emojiCode,
            ],
            set: {
              count: sql`GREATEST(0, ${messageReactionCounts.count} + ${delta})`,
            },
          });
      }

      // Bulk Insert audit trail
      if (auditRows.length > 0) {
        await tx.insert(messageReactions).values(auditRows);
      }
    });
    failedFlushes = 0;
    batch = []; // saved: from here on it must not go back into the buffer

    // 4. Acknowledge processed stream IDs
    if (streamIds.length > 0) {
      await redis.xack(STREAM, GROUP, ...streamIds);
    }

    totalProcessed += streamIds.length;
    totalFlushes++;
  } catch (err) {
    // Keep the batch and wait longer after each failure (the database may be down).
    buffer.unshift(...batch);
    retryAt = Date.now() + Math.min(2 ** failedFlushes * 500, 30000);
    failedFlushes++;
    console.error(`[Reaction Worker] Flush error, try ${failedFlushes}:`, err.cause?.message || err.message);
  } finally {
    flushSemaphore--;
  }
}

/* ---------------- CONSUME LOOP ---------------- */
async function startConsumer() {
  await setupGroup();
  console.log(`[Reaction Worker] Consumer active (${CONSUMER}). Listening on ${STREAM}...`);

  setInterval(flushReactions, FLUSH_INTERVAL);

  // First everything this worker name had read but not saved ("0"), then new entries (">").
  let cursor = process.env.WORKER_NAME ? "0" : ">";

  while (true) {
    try {
      const response = await reader.xreadgroup(
        "GROUP", GROUP, CONSUMER,
        "COUNT", String(BATCH_SIZE),
        "BLOCK", "1000",
        "STREAMS", STREAM, cursor
      );

      if (!response || response.length === 0) continue;

      const entries = response[0][1];
      if (cursor !== ">") cursor = entries.length ? entries.at(-1)[0] : ">";
      for (const [streamId, fields] of entries) {
        const parsed = parseFields(fields);
        buffer.push({
          streamId,
          ...parsed,
        });
      }

      if (buffer.length >= BATCH_SIZE) {
        await flushReactions();
      }
    } catch (err) {
      console.error("[Reaction Worker] Read loop error:", err.message);
      // Redis was emptied: the group has to exist again before reading can continue.
      if (err.message.includes("NOGROUP")) await setupGroup();
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

startConsumer().catch(console.error);
