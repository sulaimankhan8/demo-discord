import Redis from "ioredis";
import { ENV } from "../utils/env.js";

const redisUrl = new URL(ENV.REDIS_URL);

const BASE_CONFIG = {
  host: redisUrl.hostname,
  port: parseInt(redisUrl.port || "6379"),
  password: redisUrl.password || undefined,

  connectTimeout: 10000,

  retryStrategy: (times) => {
    // Never give up: after a Redis restart the process must reconnect by itself.
    if (times === 1 || times % 10 === 0) console.log(`[REDIS] Retry attempt ${times}`);
    return Math.min(times * 100, 3000);
  },

  keepAlive: 30000,
  showFriendlyErrorStack: true,
};

/* ------------------------------------------------ */
/* Main Redis Client */
/* ------------------------------------------------ */

export const redis = new Redis({
  ...BASE_CONFIG,

  commandTimeout: 10000,
  maxRetriesPerRequest: 2,

  enableReadyCheck: true,
  lazyConnect: false,

  enableAutoPipelining: false,
});

/* ------------------------------------------------ */
/* Pub/Sub */
/* ------------------------------------------------ */

export const pubClient = new Redis({
  ...BASE_CONFIG,
  maxRetriesPerRequest: 1,
});

export const subClient = new Redis({
  ...BASE_CONFIG,
  maxRetriesPerRequest: 1,
});

/* ------------------------------------------------ */
/* Logging */
/* ------------------------------------------------ */

function registerLogs(client, name) {
  client.on("connect", () =>
    console.log(`🟢 ${name} Connected`)
  );

  client.on("error", (err) =>
    console.error(`🔴 ${name} Error`, err.code, err.message)
  );

  client.on("close", () =>
    console.warn(`🟡 ${name} Connection Closed`)
  );

  client.on("reconnecting", (delay) =>
    console.log(`🟡 ${name} Reconnecting in ${delay}ms`)
  );
}

registerLogs(redis, "Redis");
registerLogs(pubClient, "PubClient");
registerLogs(subClient, "SubClient");