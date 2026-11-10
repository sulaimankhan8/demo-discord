import express from "express";
import cors from "cors";
import userRoutes from "./routes/user.routes.js";
import authRoutes from "./routes/auth.routes.js";
import messageRoutes from "./routes/message.routes.js";
import { getHealthStatus } from "./health.js";

const app = express();

app.use(
  cors({
    origin: "*", // Demo app: tighten to an allowlist before real deployment.
    methods: ["GET", "POST"],
  })
);

app.use(express.json({ limit: "64kb" }));

app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);

app.get("/health", async (_req, res) => {
  try {
    res.json(await getHealthStatus());
  } catch (err) {
    console.error("[GET /health]", err);
    res.status(500).json({ status: "error" });
  }
});

export default app;
