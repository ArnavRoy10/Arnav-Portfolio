/**
 * Login / logout / session lookup. No registration endpoint exists.
 */
import { Hono } from "hono";
import { rateLimit, resetRateLimit, T } from "../db.js";
import {
  clearCookie,
  clientKey,
  createSession,
  currentUser,
  destroySession,
  sessionCookie,
  sessionToken,
  verifyPassword,
} from "../auth.js";

const app = new Hono();

const LOGIN_LIMIT = 8;
const LOGIN_WINDOW = 10 * 60 * 1000;

app.post("/login", async (c) => {
  let body;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid request" }, 400);
  }

  const key = `login:${clientKey(c)}`;
  const rate = await rateLimit(key, LOGIN_LIMIT, LOGIN_WINDOW);
  if (!rate.ok) {
    return c.json({ error: `Too many attempts. Try again in ${rate.retryAfter}s.` }, 429);
  }

  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!email || !password) return c.json({ error: "Email and password are required." }, 400);

  const user = await T.adminUsers.get({ email });
  const valid = user ? await verifyPassword(password, user.password_hash) : false;

  if (!valid) return c.json({ error: "Invalid email or password." }, 401);

  await resetRateLimit(key);
  const { token } = await createSession(user.id);
  c.header("Set-Cookie", sessionCookie(token));
  return c.json({ user: { id: user.id, email: user.email, name: user.name } });
});

app.post("/logout", async (c) => {
  const token = sessionToken(c);
  if (token) await destroySession(token);
  c.header("Set-Cookie", clearCookie());
  return c.json({ ok: true });
});

app.get("/me", async (c) => {
  const user = await currentUser(c);
  if (!user) return c.json({ error: "Not signed in" }, 401);
  return c.json({ user: { id: user.id, email: user.email, name: user.name } });
});

export default app;
