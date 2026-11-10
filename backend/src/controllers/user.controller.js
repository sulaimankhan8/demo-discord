import { createUser } from "../services/user.service.js";

export async function registerUser(req, res) {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";

  if (!username || username.length > 32) {
    return res.status(400).json({ error: "Username required (max 32 characters)" });
  }

  try {
    const user = await createUser(username);
    res.json(user);
  } catch (err) {
    console.error("[POST /users/register]", err);
    res.status(500).json({ error: "Failed to register user" });
  }
}
