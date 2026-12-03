/**
 * One-time (and safe to repeat) setup against your MongoDB Atlas database:
 *   1. creates the indexes
 *   2. adds the starter content if the collections are empty
 *   3. creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD
 *
 * Run with: npm run db:setup   (reads MONGODB_URI etc. from .env)
 */
import "../server/env.js";
import { closeDb, ensureIndexes } from "../server/db.js";
import { seed } from "../server/seed.js";
import { ensureAdmin } from "../server/seed-admin.js";

try {
  await ensureIndexes();
  console.log("  Indexes ready.");

  await seed();
  console.log("  Starter content ready.");

  const admin = await ensureAdmin();
  console.log(admin === "exists" ? "  Admin account already exists." : `  Admin account created: ${admin}`);
  console.log("\n  Done.\n");
} catch (error) {
  console.error(`\n  Setup failed: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await closeDb();
}
