/**
 * First-run setup that used to need a terminal. The first request after a
 * deploy creates the indexes, adds the starter content and, when ADMIN_EMAIL
 * and ADMIN_PASSWORD are set, the admin account. Once an admin exists a marker
 * is stored, so later requests skip all of it with a single lookup.
 */
import { T, collection, ensureIndexes } from "./db.js";
import { seed } from "./seed.js";
import { ensureAdmin } from "./seed-admin.js";

let ready = null;

async function setup() {
  const meta = await collection("meta");
  if (await meta.findOne({ _id: "initialized" })) return;

  await ensureIndexes();
  await seed();

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    try {
      await ensureAdmin();
    } catch (error) {
      // A short password must not take the whole site down; the login just won't work yet.
      console.error(`Admin setup skipped: ${error.message}`);
    }
  }

  if ((await T.adminUsers.count()) > 0) {
    await meta.updateOne({ _id: "initialized" }, { $set: { at: new Date() } }, { upsert: true });
  }
}

export function ensureReady() {
  ready ??= setup().catch((error) => {
    ready = null; // try again on the next request
    throw error;
  });
  return ready;
}

/** A plain-English reason for a database failure, safe to show publicly. */
export function explainDbError(error) {
  const text = String(error?.message || error);
  if (/MONGODB_URI is not set/i.test(text)) return "MONGODB_URI is not set in the Vercel environment variables.";
  if (/authentication failed|bad auth/i.test(text)) {
    return "The database rejected the username or password in MONGODB_URI.";
  }
  if (/whitelist|isn't whitelisted|server selection|timed out|ENOTFOUND|querySrv|ECONNREFUSED/i.test(text)) {
    return "Cannot reach the database. In MongoDB Atlas, open Network Access and allow 0.0.0.0/0, and check the host name in MONGODB_URI.";
  }
  if (/invalid scheme|invalid connection string|URI/i.test(text)) return "MONGODB_URI is not a valid connection string.";
  return "The database setup failed. See the Vercel function logs for details.";
}
