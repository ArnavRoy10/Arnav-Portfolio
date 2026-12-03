/**
 * The whole backend as one Hono app: JSON API, crawler-facing pages (robots,
 * sitemap, social cards, HTML shell) and the install QR code.
 *
 * It runs on Vercel through api/index.js and locally through server/dev.js.
 * Static files (assets, frames, fonts) are served by Vercel's CDN, not here.
 */
import { Hono } from "hono";
import QRCode from "qrcode";
import { currentUser } from "./auth.js";
import { ensureReady, explainDbError } from "./init.js";
import publicRoutes from "./routes/public.js";
import authRoutes from "./routes/auth.js";
import adminRoutes from "./routes/admin.js";
import { publishedProject, renderShell, robotsTxt, shellHtml, sitemapXml } from "./seo.js";
import { projectCard } from "./og-image.js";

// Absolute URLs for canonical/OG tags. SITE_URL wins so a preview deployment or
// proxy does not leak its own address into the metadata. Behind TLS termination
// the request itself looks like plain http, so the forwarded headers matter.
const originOf = (c) => {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, "");
  const url = new URL(c.req.url);
  const proto = c.req.header("x-forwarded-proto")?.split(",")[0].trim() || url.protocol.replace(":", "");
  const host = c.req.header("x-forwarded-host")?.split(",")[0].trim() || url.host;
  return `${proto}://${host}`;
};

const app = new Hono();

// ---- Security headers ------------------------------------------------------
// Scripts, connections and fonts are covered by default-src 'self'. Style
// attributes are allowed because React writes them; no inline script is emitted.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:", // favicon + uploaded covers + admin-entered image URLs
  "media-src 'self' https:", // uploaded or remote MP4/WebM previews
  "frame-src https://www.youtube.com https://player.vimeo.com",
  "object-src 'none'",
  // These three have no default-src fallback, so they must be explicit.
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// Uploads are user content: a sandboxed policy means a stray document can never
// run as a page on this origin (images and media still render in <img>/<video>).
const UPLOAD_SECURITY_POLICY = "default-src 'none'; img-src 'self'; media-src 'self'; sandbox";

const HSTS = "max-age=31536000; includeSubDomains";

app.use("*", async (c, next) => {
  await next();
  const isUpload = c.req.path.startsWith("/api/files/");
  c.header("Content-Security-Policy", isUpload ? UPLOAD_SECURITY_POLICY : CONTENT_SECURITY_POLICY);
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("X-Frame-Options", "DENY");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  c.header("Cross-Origin-Opener-Policy", "same-origin");
  if (originOf(c).startsWith("https://")) c.header("Strict-Transport-Security", HSTS);
});

// First request after a deploy: create indexes, starter content and the admin.
app.use("/api/*", async (c, next) => {
  if (c.req.path !== "/api/health") await ensureReady();
  await next();
});

// API responses are never cached unless a route opts in with its own header.
app.use("/api/*", async (c, next) => {
  await next();
  if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
});

// Block cross-site writes to the admin API. Session cookies are scoped to the
// host, so the check compares hostnames.
app.use("/api/admin/*", async (c, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
    const origin = c.req.header("origin");
    if (origin) {
      const crossOrigin = new URL(origin).hostname !== new URL(c.req.url).hostname;
      if (crossOrigin) return c.json({ error: "Cross-origin request blocked" }, 403);
    }
  }
  await next();
});

app.onError((error, c) => {
  console.error(error);
  if (c.req.path.startsWith("/api/")) return c.json({ error: "Something went wrong on the server." }, 500);
  return c.text("Something went wrong on the server.", 500);
});

// Open this URL after deploying: it says whether the database is reachable.
app.get("/api/health", async (c) => {
  try {
    await ensureReady();
    return c.json({ ok: true, database: "connected", time: new Date().toISOString() });
  } catch (error) {
    console.error(error);
    return c.json({ ok: false, database: "error", problem: explainDbError(error) }, 500);
  }
});
app.get("/api/session", async (c) => {
  const user = await currentUser(c);
  return c.json({ user: user || null });
});

app.route("/api", publicRoutes);
app.route("/api/auth", authRoutes);
app.route("/api/admin", adminRoutes);

app.all("/api/*", (c) => c.json({ error: "Not found" }, 404));

app.get("/robots.txt", (c) => c.text(robotsTxt(originOf(c)), 200, { "Cache-Control": "public, max-age=3600" }));

app.get("/sitemap.xml", async (c) => {
  await ensureReady();
  return c.body(await sitemapXml(originOf(c)), 200, {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
  });
});

// Per-project social cards, cached by the CDN. The ?v= in the URL changes
// whenever the cover does, so a long cache is safe.
app.get("/og/:file", async (c) => {
  await ensureReady();
  const project = await publishedProject(c.req.param("file").replace(/\.png$/i, ""));
  if (!project) return c.notFound();
  const png = await projectCard(project, originOf(c));
  if (!png) return c.redirect("/og-image.png", 302);
  return c.body(png, 200, {
    "Content-Type": "image/png",
    "Cache-Control": "public, max-age=86400, s-maxage=604800",
  });
});

// QR code for the install page, generated from this site's own address.
const qrCache = new Map();
app.get("/app/qr.svg", async (c) => {
  const target = `${originOf(c)}/install`;
  if (!qrCache.has(target)) {
    const svg = await QRCode.toString(target, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#05070aff", light: "#ffffffff" },
    });
    // Without intrinsic dimensions Safari sizes the image from its 1:1 viewBox.
    qrCache.set(target, svg.replace("<svg ", '<svg width="240" height="240" '));
  }
  return c.body(qrCache.get(target), 200, {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
  });
});

// Every other path is a page of the React app. It goes through the shell so
// crawlers and link previews get route-specific tags.
app.get("*", async (c) => {
  if (!shellHtml()) {
    return c.html(
      '<!doctype html><body style="background:#05070a;color:#dbe4f0;font-family:system-ui;padding:3rem">' +
        "<h1>Portfolio API is running</h1><p>Run <code>npm run dev</code> for the app, or <code>npm run build</code> then <code>npm start</code>.</p></body>",
      503,
    );
  }
  await ensureReady();
  const html = await renderShell(c.req.path, originOf(c));
  return c.html(html, 200, {
    "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
  });
});

export default app;
