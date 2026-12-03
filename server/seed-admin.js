/**
 * Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD. Nothing is
 * hard-coded in the client, and there is no public sign-up route.
 */
import { T } from "./db.js";
import { hashPassword } from "./auth.js";

export async function ensureAdmin() {
  if ((await T.adminUsers.count()) > 0) return "exists";

  const email = String(process.env.ADMIN_EMAIL || "").toLowerCase().trim();
  const password = String(process.env.ADMIN_PASSWORD || "");
  if (!email || password.length < 12) {
    throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters before running the setup.");
  }

  await T.adminUsers.insert({ email, password_hash: await hashPassword(password), name: "Admin" });
  return email;
}
