import os from "os";
import dotenv from "dotenv";
dotenv.config();

const positiveInt = (value, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export const ENV = {
  // Frontend and README default to the backend on port 4000.
  PORT: Number(process.env.PORT) || 4000,
  DATABASE_URL: process.env.DATABASE_URL,
  REDIS_URL: process.env.REDIS_URL || "redis://localhost:6379",
  PUBLIC_IP: process.env.PUBLIC_IP || "127.0.0.1",
  SSL_KEY_PATH: process.env.SSL_KEY_PATH,
  SSL_CERT_PATH: process.env.SSL_CERT_PATH,
  // Set to "1" to re-enable the periodic metrics console logging.
  DEBUG_METRICS: process.env.DEBUG_METRICS === "1",

  // Websites allowed to call the backend, comma separated. "*" allows all (local development).
  CORS_ORIGINS: (process.env.CORS_ORIGINS || "*").split(",").map((o) => o.trim()).filter(Boolean),
  // Voice: one mediasoup worker per CPU core, each on one UDP+TCP port (RTC_PORT, RTC_PORT+1, ...).
  MEDIASOUP_WORKERS: positiveInt(process.env.MEDIASOUP_WORKERS, os.cpus().length),
  RTC_PORT: positiveInt(process.env.RTC_PORT, 44444),
  // Database connections per process. Hosted free plans allow few in total.
  DB_POOL_MAX: positiveInt(process.env.DB_POOL_MAX, 10),
  // How many entries each Redis stream keeps, so Redis can't grow without limit.
  STREAM_MAXLEN: positiveInt(process.env.STREAM_MAXLEN, 500000),
  // Set to "0" to stop queueing these jobs (then their worker need not run).
  NOTIFICATIONS_ENABLED: process.env.NOTIFICATIONS_ENABLED !== "0",
  ANALYTICS_ENABLED: process.env.ANALYTICS_ENABLED !== "0",
};

/** Stops a production start that would look healthy but not work. */
export function assertServerEnv() {
  if (process.env.NODE_ENV !== "production") return;
  const problems = [];
  if (!ENV.DATABASE_URL) problems.push("DATABASE_URL is not set");
  if (ENV.PUBLIC_IP === "127.0.0.1") problems.push("PUBLIC_IP is not set to the server's public address, so voice can't connect");
  if (ENV.CORS_ORIGINS.includes("*")) problems.push("CORS_ORIGINS is not set to the website's address");
  if (problems.length) throw new Error(`Bad production settings: ${problems.join("; ")}`);
}
