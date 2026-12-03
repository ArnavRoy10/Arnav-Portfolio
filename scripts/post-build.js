/**
 * Runs after `vite build`. Moves dist/index.html to server/shell.html so Vercel
 * does not serve it as a static file: every page, including "/", is rendered
 * by the function, which fills in per-route SEO tags before sending it.
 */
import { copyFileSync, existsSync, rmSync } from "node:fs";

if (!existsSync("dist/index.html")) {
  console.error("dist/index.html not found. Did the Vite build fail?");
  process.exit(1);
}
copyFileSync("dist/index.html", "server/shell.html");
rmSync("dist/index.html");
console.log("Moved dist/index.html -> server/shell.html");
