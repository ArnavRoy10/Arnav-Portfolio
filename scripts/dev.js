/**
 * Dev runner: API server (restarts on change) + Vite dev server.
 * Ctrl+C stops both. Needs Node 20.12 or newer.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

// Vite does not export its bin file, so find it through package.json.
const require = createRequire(import.meta.url);
const vitePackage = require.resolve("vite/package.json");
const { bin } = require(vitePackage);
const vite = join(dirname(vitePackage), typeof bin === "string" ? bin : bin.vite);

const children = [
  spawn(process.execPath, ["--watch", "server/dev.js"], { stdio: "inherit" }),
  spawn(process.execPath, [vite], { stdio: "inherit" }),
];

const shutdown = () => {
  for (const child of children) child.kill();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
for (const child of children) child.on("exit", (code) => code && shutdown());
