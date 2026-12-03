import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";

/** Public routes plus the 404 route. `/admin/dashboard` is covered by the auth tests. */
export const ROUTES = [
  "/",
  "/about",
  "/projects",
  "/skills",
  "/experience",
  "/resume",
  "/contact",
  "/install",
  "/admin/login",
  "/this-route-does-not-exist",
];

/** Admin credentials for the authenticated flows, read without ever printing them. */
export function adminCreds() {
  const file = resolve(ROOT, ".env");
  const env = {};
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
  const email = process.env.ADMIN_EMAIL || env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD;
  return email && password ? { email, password } : null;
}
