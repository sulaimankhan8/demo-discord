import express from "express";
import cors from "cors";
import userRoutes from "./routes/user.routes.js";
import authRoutes from "./routes/auth.routes.js";
import messageRoutes from "./routes/message.routes.js";
import { getHealthStatus, isReady } from "./health.js";
import { isAllowedOrigin } from "./utils/origins.js";

const app = express();
app.disable("x-powered-by");

app.use(
  cors({
    origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
    methods: ["GET", "POST"],
  })
);

app.use(express.json({ limit: "64kb" }));

app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);

// Cheap check for Docker and uptime monitors. Doesn't touch the database.
app.get("/healthz", async (_req, res) => {
  const ready = await isReady();
  res.status(ready ? 200 : 503).json({ ok: ready });
});

app.get("/health", async (_req, res) => {
  try {
    res.json(await getHealthStatus());
  } catch (err) {
    console.error("[GET /health]", err);
    res.status(500).json({ status: "error" });
  }
});

export default app;
