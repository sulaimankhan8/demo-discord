import { loginOrCreate } from "../services/auth.service.js";

export async function login(req, res) {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";

  if (!username || username.length > 32) {
    return res.status(400).json({ error: "Username required (max 32 characters)" });
  }

  try {
    const user = await loginOrCreate(username);
    res.json(user);
  } catch (err) {
    // Don't leak internal error details to the client.
    console.error("[POST /auth/login]", err);
    res.status(500).json({ error: "Login failed" });
  }
}
