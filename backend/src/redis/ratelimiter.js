import { redis } from "./index.js";

const WINDOW_SECONDS = 1;
const MAX_PER_WINDOW = 20;

/**
 * Fixed-window rate limit: MAX_PER_WINDOW messages per WINDOW_SECONDS per user.
 * INCR and EXPIRE run in one MULTI so the key can never be left without a TTL
 * (the old code set the TTL in a second round trip, which could be skipped on
 * a crash and leave the user rate-limited forever).
 */
export async function canSendMessage(userId) {
  const key = `rate:user:${userId}`;

  const [[incrErr, count]] = await redis
    .multi()
    .incr(key)
    .expire(key, WINDOW_SECONDS, "NX")
    .exec();

  if (incrErr) throw incrErr;
  return count <= MAX_PER_WINDOW;
}
