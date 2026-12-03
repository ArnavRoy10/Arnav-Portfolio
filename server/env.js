/**
 * Loads .env for local runs. On Vercel the variables come from the project
 * settings, so a missing file is fine. Existing variables are never overridden.
 */
import { existsSync } from "node:fs";

if (existsSync(".env") && typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(".env");
  } catch {
    /* an unreadable .env just means the real environment is used */
  }
}
