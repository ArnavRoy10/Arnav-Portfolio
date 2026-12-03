/**
 * Vercel entry point. vercel.json rewrites every dynamic path to this function;
 * the Hono app then routes by the original URL.
 */
import { getRequestListener } from "@hono/node-server";
import app from "../server/app.js";

export default getRequestListener(app.fetch);
