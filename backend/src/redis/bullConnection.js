import { ENV } from "../utils/env.js";

const redisUrl = new URL(ENV.REDIS_URL);

/**
 * Connection options for BullMQ queues and workers.
 *
 * BullMQ requires maxRetriesPerRequest: null on its (blocking) connections and
 * warns/overrides when handed the shared app client, which uses different
 * settings. Passing options instead of a client also lets BullMQ manage its
 * own connections.
 */
export const bullConnection = {
  host: redisUrl.hostname,
  port: parseInt(redisUrl.port || "6379", 10),
  password: redisUrl.password || undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};
