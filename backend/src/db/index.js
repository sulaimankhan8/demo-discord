import { drizzle } from "drizzle-orm/node-postgres";
import pkg from "pg";
import * as schema from "./schema.js";
import { ENV } from "../utils/env.js";

const { Pool } = pkg;

const pool = new Pool({
  connectionString: ENV.DATABASE_URL,
  max: ENV.DB_POOL_MAX,
  connectionTimeoutMillis: 10000,
});

// Without a listener, the database dropping an idle connection would crash the process.
pool.on("error", (err) => console.error("[DB] Idle connection error:", err.message));

export const db = drizzle(pool, { schema });
