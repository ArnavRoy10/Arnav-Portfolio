/**
 * Local server: the same Hono app as production, on port 3000. After
 * `npm run build` it also serves dist/ so the built site can be tried locally.
 */
import "./env.js";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import app from "./app.js";

const local = new Hono();
local.use("/*", serveStatic({ root: "./dist" }));
local.route("/", app);

const port = Number(process.env.APP_PORT || 3000);
serve({ fetch: local.fetch, port, hostname: "127.0.0.1" }, () => {
  console.log(`\n  API ready on http://127.0.0.1:${port}\n`);
});
