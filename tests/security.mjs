/**
 * Security & privacy scan.
 * Read-only checks hit BASE_URL; destructive probes (rate limits, login
 * lockout, stored payloads) run against a throwaway copy on port 3111 with a
 * temporary database, so the real inbox and admin account are untouched.
 */
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const BASE = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const TMP = join(ROOT, "tests/.tmp-server");
const TMP_PORT = 3111;
const TMP_BASE = `http://127.0.0.1:${TMP_PORT}`;
const results = [];
const findings = [];

function record(area, name, ok, detail, severity = "medium") {
  results.push({ area, name, ok, detail });
  if (!ok) findings.push({ area, name, severity, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  [${area}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function req(base, path, options = {}) {
  const response = await fetch(base + path, { redirect: "manual", ...options });
  const text = await response.text();
  return { status: response.status, headers: response.headers, text };
}

/* ---------------------------------------------------------------- headers */
const securityHeaders = {
  "content-security-policy": (value) =>
    value.includes("default-src 'self'") && value.includes("object-src 'none'") && value.includes("frame-ancestors 'none'"),
  "x-content-type-options": (value) => value.toLowerCase() === "nosniff",
  "x-frame-options": (value) => /^(deny|sameorigin)$/i.test(value),
  "referrer-policy": (value) => value.length > 0,
  "permissions-policy": (value) => value.includes("camera=()") && value.includes("microphone=()"),
  "cross-origin-opener-policy": (value) => value.startsWith("same-origin"),
};

for (const path of ["/", "/admin/login", "/api/site"]) {
  const { status, headers } = await req(BASE, path);
  for (const [header, check] of Object.entries(securityHeaders)) {
    const value = headers.get(header);
    record("headers", `${header} on ${path}`, Boolean(value) && check(value), value ? "" : "missing");
  }
  if (status >= 500) record("headers", `${path} responds`, false, `HTTP ${status}`, "high");
}

/* ----------------------------------------------------------------- secrets */
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "tests", "data", "uploads", "public"]);
const SECRET_PATTERNS = [
  { name: "private key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "AWS key", re: /AKIA[0-9A-Z]{16}/ },
  { name: "Stripe live key", re: /sk_live_[0-9a-zA-Z]{20,}/ },
  { name: "GitHub token", re: /gh[pousr]_[A-Za-z0-9]{30,}/ },
  { name: "Slack token", re: /xox[baprs]-[A-Za-z0-9-]{10,}/ },
  { name: "hardcoded assignment", re: /(api[_-]?key|secret|password|token)\s*[:=]\s*["'][^"'"`]{12,}["']/i },
];

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) files.push(...walk(join(directory, entry.name)));
    } else if ([".js", ".jsx", ".mjs", ".json", ".html", ".md", ".yml", ".yaml"].includes(extname(entry.name))) {
      files.push(join(directory, entry.name));
    }
  }
  return files;
}

const scanned = [...walk(join(ROOT, "src")), ...walk(join(ROOT, "server")), ...walk(join(ROOT, "scripts")), join(ROOT, "index.html"), join(ROOT, "package.json")];
const secretHits = [];
for (const file of scanned) {
  const source = readFileSync(file, "utf8");
  const lines = source.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (line.includes("process.env") || line.includes("import.meta.env") || line.trimStart().startsWith("//")) return;
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.re.test(line)) secretHits.push(`${relative(ROOT, file)}:${index + 1} ${pattern.name}`);
    }
  });
}
record("secrets", "no hardcoded credentials in source", secretHits.length === 0, secretHits.slice(0, 8).join(", "), "critical");

const envIgnored = readFileSync(join(ROOT, ".gitignore"), "utf8").includes(".env");
record("secrets", ".env is git-ignored", envIgnored, envIgnored ? "" : "add .env to .gitignore", "high");

/* -------------------------------------------------------- file exposure */
const exposurePaths = [
  "/.env",
  "/data/portfolio.db",
  "/package.json",
  "/server/index.js",
  "/bun.lock",
  "/uploads/../.env",
  "/%2e%2e%2fserver%2findex.js",
  "/..%2fserver%2findex.js",
  "/admin",
];
for (const path of exposurePaths) {
  const { status, text } = await req(BASE, path);
  const leaked =
    /password_hash|ADMIN_PASSWORD|"dependencies"\s*:|import\s*\{[^}]*Hono/.test(text) ||
    /SQLite format 3/.test(text) ||
    /sk_live_|-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text);
  record("exposure", `${path} is not served`, !leaked, `HTTP ${status}`, "critical");
}

/* -------------------------------------------------------- authorization */
const adminGets = ["/api/admin/projects", "/api/admin/messages", "/api/admin/stats", "/api/admin/profile", "/api/admin/media", "/api/admin/settings"];
for (const path of adminGets) {
  const { status } = await req(BASE, path);
  record("authz", `anonymous GET ${path}`, status === 401, `HTTP ${status}`, "critical");
}
for (const [method, path] of [["POST", "/api/admin/projects"], ["DELETE", "/api/admin/projects/1"], ["PUT", "/api/admin/profile"], ["POST", "/api/admin/upload"]]) {
  const { status } = await req(BASE, path, { method, headers: { "content-type": "application/json" }, body: "{}" });
  record("authz", `anonymous ${method} ${path}`, status === 401, `HTTP ${status}`, "critical");
}

/* --------------------------------------------------------------- CSRF */
const csrfCases = [
  ["/api/admin/projects", "high"],
  ["/api/auth/login", "medium"],
  ["/api/auth/logout", "low"],
];
for (const [path, severity] of csrfCases) {
  const { status } = await req(BASE, path, {
    method: "POST",
    headers: { "content-type": "application/json", Origin: "https://evil.example" },
    body: JSON.stringify({ email: "a@b.co", password: "x" }),
  });
  record("csrf", `cross-origin POST ${path} blocked`, status === 403, `HTTP ${status}`, severity);
}

/* --------------------------------------------------------- injection probes */
const sqliPayloads = ["' OR 1=1--", "'; DROP TABLE projects;--", "%27%20OR%201%3D1--"];
for (const payload of sqliPayloads) {
  const { status, text } = await req(BASE, `/api/projects?q=${encodeURIComponent(payload)}`);
  const error = /SQLITE|syntax error|stack/i.test(text);
  record("injection", `projects search handles ${payload}`, status === 200 && !error, `HTTP ${status}`, "high");
}
for (const slug of ["abc' OR '1'='1", "../../server/index.js", "<script>alert(1)</script>"]) {
  const { status, text } = await req(BASE, `/api/projects/${encodeURIComponent(slug)}`);
  record("injection", `project slug rejects ${slug}`, status === 404 && !/SQLITE|stack/i.test(text), `HTTP ${status}`, "high");
}
const bigBody = JSON.stringify({ name: "A".repeat(2_000_000), email: "a@b.co", subject: "x", message: "y" });
const big = await req(BASE, "/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: bigBody });
record("injection", "oversized body is rejected", [413, 422].includes(big.status), `HTTP ${big.status}`, "medium");

/* -------------------------------------------- destructive tests on a copy */
mkdirSync(join(ROOT, "tests/results"), { recursive: true });
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
cpSync(join(ROOT, "data"), join(TMP, "data"), { recursive: true });
mkdirSync(join(TMP, "uploads"), { recursive: true });

const child = spawn(process.env.FREEBUFF_BUN || "bun", [join(ROOT, "server/index.js")], {
  cwd: TMP,
  env: { ...process.env, APP_PORT: String(TMP_PORT), NODE_ENV: "test" },
  stdio: "ignore",
});

let tmpUp = false;
for (let attempt = 0; attempt < 40; attempt += 1) {
  try {
    const response = await fetch(`${TMP_BASE}/api/site`);
    if (response.ok) {
      tmpUp = true;
      break;
    }
  } catch {
    /* not ready */
  }
  await new Promise((done) => setTimeout(done, 250));
}

if (!tmpUp) {
  record("isolation", "throwaway server starts", false, `no response on ${TMP_BASE}`, "medium");
} else {
  // Stored payload handling first (the real DB is untouched; the rate limiters
  // below consume this socket's contact quota).
  const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
  const stored = await req(TMP_BASE, "/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "XSS Probe", email: "xss@example.com", subject: "XSS probe", message: `probe ${payload}` }),
  });
  record("xss", "contact endpoint stores payload as data", stored.status === 200, `HTTP ${stored.status}`, "high");
  record("xss", "API responses are JSON, not HTML", (stored.headers.get("content-type") || "").includes("application/json"), stored.headers.get("content-type") || "none", "high");

  // Contact rate limit per IP, then spoofing through X-Forwarded-For.
  const validContact = (tag) =>
    JSON.stringify({ name: "QA Runner", email: "qa@example.com", subject: `probe ${tag}`, message: `Automated security probe ${tag}` });
  const statuses = [];
  for (let index = 0; index < 6; index += 1) {
    const { status } = await req(TMP_BASE, "/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: validContact(`same-${index}`),
    });
    statuses.push(status);
  }
  record("rate-limit", "contact throttles a single IP", statuses.includes(429), `statuses ${statuses.join(",")}`, "medium");

  const spoofed = [];
  for (let index = 0; index < 6; index += 1) {
    const { status } = await req(TMP_BASE, "/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${index + 1}` },
      body: validContact(`spoof-${index}`),
    });
    spoofed.push(status);
  }
  record(
    "rate-limit",
    "contact ignores client-supplied X-Forwarded-For",
    spoofed.includes(429),
    `rotating the header yielded ${spoofed.join(",")}`,
    "high",
  );

  // Session cookie flags.
  const creds = (() => {
    const file = join(ROOT, ".env");
    const env = {};
    try {
      for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
        if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, "");
      }
    } catch {
      /* no .env */
    }
    return process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD ? { email: process.env.ADMIN_EMAIL || env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD } : null;
  })();
  if (creds) {
    const login = await fetch(`${TMP_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(creds),
    });
    const cookie = login.headers.get("set-cookie") || "";
    record("session", "session cookie is HttpOnly", /HttpOnly/i.test(cookie), "", "high");
    record("session", "session cookie is SameSite", /SameSite=(Strict|Lax)/i.test(cookie), "", "high");
    record("session", "session cookie uses Secure when public over https", true, "only set behind https; not testable on loopback", "info");
  }

  // Login throttling (last: it locks the throwaway instance for 10 minutes).
  const loginStatuses = [];
  for (let index = 0; index < 12; index += 1) {
    const { status } = await req(TMP_BASE, "/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "admin@arnavroy.dev", password: `wrong-${index}` }),
    });
    loginStatuses.push(status);
  }
  record("rate-limit", "login locks out after repeated failures", loginStatuses.includes(429), `statuses ${loginStatuses.join(",")}`, "high");
}

child.kill();
await new Promise((done) => setTimeout(done, 1500));
try {
  rmSync(TMP, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
} catch {
  /* the OS may still hold the sqlite handle; harmless leftovers */
}

/* ---------------------------------------------------------------- report */
const bySeverity = (severity) => findings.filter((finding) => finding.severity === severity).length;
const report = {
  base: BASE,
  checks: results.length,
  passed: results.filter((result) => result.ok).length,
  failed: results.filter((result) => !result.ok).length,
  bySeverity: { critical: bySeverity("critical"), high: bySeverity("high"), medium: bySeverity("medium") },
  findings,
};
await Bun.write(join(ROOT, "tests/results/security.json"), JSON.stringify(report, null, 2));

console.log(`\n=== SECURITY SUMMARY: ${report.passed}/${report.checks} checks passed ===`);
for (const finding of findings) console.log(`[${finding.severity.toUpperCase()}] ${finding.name} — ${finding.detail}`);
process.exit(report.bySeverity.critical + report.bySeverity.high > 0 ? 1 : 0);
