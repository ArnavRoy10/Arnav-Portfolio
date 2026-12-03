/**
 * Session + password helpers. Sessions are random 32-byte tokens; only their
 * SHA-256 hash is stored, so a database leak cannot be replayed as a cookie.
 * Passwords use scrypt from node:crypto, so there is no native module to ship.
 */
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { T, collection } from "./db.js";

const scrypt = promisify(scryptCallback);
const COOKIE = "arv_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const SCRYPT = { N: 16384, r: 8, p: 1 };

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, n, r, p, salt, hash] = String(stored || "").split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await scrypt(password, Buffer.from(salt, "base64"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const hashToken = (token) => createHash("sha256").update(token).digest("hex");

const randomToken = () => randomBytes(32).toString("hex");

export async function createSession(userId) {
  const token = randomToken();
  const expires = new Date(Date.now() + MAX_AGE_SECONDS * 1000);
  // MongoDB deletes the document itself once expires_at has passed (TTL index).
  await (await collection("sessions")).insertOne({
    _id: hashToken(token),
    user_id: userId,
    expires_at: expires,
    created_at: new Date(),
  });
  return { token, expires };
}

export async function destroySession(token) {
  await (await collection("sessions")).deleteOne({ _id: hashToken(token) });
}

export async function destroyUserSessions(userId) {
  await (await collection("sessions")).deleteMany({ user_id: userId });
}

export function sessionCookie(token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}${secure}`;
}

export function clearCookie() {
  return `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}

function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

export const sessionToken = (c) => readCookie(c.req.header("cookie"), COOKIE);

export async function currentUser(c) {
  const token = sessionToken(c);
  if (!token) return null;
  const session = await (await collection("sessions")).findOne({
    _id: hashToken(token),
    expires_at: { $gt: new Date() },
  });
  if (!session) return null;
  const user = await T.adminUsers.get({ id: session.user_id });
  if (!user) return null;
  return { id: user.id, email: user.email, name: user.name, expires_at: session.expires_at };
}

export async function requireAdmin(c, next) {
  const user = await currentUser(c);
  if (!user) return c.json({ error: "Authentication required" }, 401);
  c.set("user", user);
  await next();
}

/**
 * Visitor address for rate limiting. Vercel overwrites these headers at the
 * edge, so a visitor cannot choose their own value in production.
 */
export const clientKey = (c) =>
  c.req.header("x-vercel-forwarded-for")?.split(",")[0].trim() ||
  c.req.header("x-real-ip") ||
  c.req.header("x-forwarded-for")?.split(",")[0].trim() ||
  "local";
