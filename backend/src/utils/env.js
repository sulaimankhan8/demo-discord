import dotenv from "dotenv";
dotenv.config();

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
};
