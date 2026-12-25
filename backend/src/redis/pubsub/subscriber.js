import Redis from "ioredis";
import { ENV } from "../../utils/env.js";

// Dedicated connection: a client in subscriber mode can't run normal commands.
export const subscriber = new Redis(ENV.REDIS_URL, {
  maxRetriesPerRequest: 3,  // ✅ Changed from null
  enableReadyCheck: true,
  connectTimeout: 10000,
  commandTimeout: 5000,
  retryStrategy: (times) => {
    if (times === 1 || times % 10 === 0) console.log(`[SUBSCRIBER] Retry attempt ${times}`);
    return Math.min(times * 100, 3000);
  },
});