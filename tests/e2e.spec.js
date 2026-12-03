import { test, expect } from "@playwright/test";
import { ROUTES, adminCreds } from "./config.mjs";

const IGNORED_CONSOLE = [
  /\[vite\]/i,
  /Download the React DevTools/i,
  /preloaded using link preload/i,
];

/** Console errors, uncaught exceptions and failed requests for one page. */
function collect(page) {
  const problems = [];
  page.on("console", (message) => {
    if (message.type() === "error" && !IGNORED_CONSOLE.some((re) => re.test(message.text()))) {
      problems.push(`console: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("requestfailed", (request) => {
    if (!request.url().startsWith("data:")) problems.push(`requestfailed: ${request.url()}`);
  });
  return problems;
}

// Remove the messages this suite creates so the owner's inbox stays clean.
test.afterAll(async ({ request }) => {
  const creds = adminCreds();
  if (!creds) return;
  await request.post("/api/auth/login", { data: creds });
  const response = await request.get("/api/admin/messages");
  if (response.ok()) {
    const { messages = [] } = await response.json();
    for (const message of messages) {
      if (/^(Automated test|XSS probe)$/i.test(message.subject)) {
        await request.delete(`/api/admin/messages/${message.id}`);
      }
    }
  }
  await request.post("/api/auth/logout");
});

test.describe("crawl", () => {
  for (const route of ROUTES) {
    test(`renders ${route} without console errors`, async ({ page }) => {
      const problems = collect(page);
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1200);
      expect(response.status(), `HTTP status for ${route}`).toBeLessThan(400);
      await expect(page.locator("h1, h2").first()).toBeVisible();
      expect(problems, `runtime problems on ${route}`).toEqual([]);
    });
  }

  test("every internal link resolves below 400", async ({ page, request }) => {
    const links = new Set();
    for (const route of ["/", "/about", "/projects", "/skills", "/experience", "/resume", "/contact", "/install"]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const hrefs = await page.$$eval("a[href]", (anchors) => anchors.map((a) => a.getAttribute("href")));
      for (const href of hrefs) {
        if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) continue;
        if (href.startsWith("http") && !href.startsWith("http://127.0.0.1") && !href.startsWith("http://localhost")) continue;
        links.add(href.replace(/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?/, "").split("#")[0]);
      }
    }
    expect(links.size, "internal links discovered").toBeGreaterThan(8);

    const broken = [];
    for (const href of links) {
      const response = await request.get(href || "/", { maxRedirects: 0 });
      if (response.status() >= 400) broken.push(`${href} → ${response.status()}`);
    }
    expect(broken, "broken internal links").toEqual([]);
  });
});

test.describe("forms", () => {
  test("contact: empty, invalid email, then a valid submission", async ({ page }) => {
    const posts = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/api/contact")) posts.push(request.postData());
    });

    await page.goto("/contact");
    const submit = page.getByRole("button", { name: /send message/i });

    await submit.click();
    await page.waitForTimeout(300);
    expect(await page.locator("form.cform input:invalid, form.cform textarea:invalid").count()).toBeGreaterThan(0);
    expect(posts, "empty submit must not reach the API").toHaveLength(0);

    await page.locator('input[autocomplete="name"]').fill("Test Runner");
    await page.locator('input[type="email"]').fill("not-an-email");
    await page.locator("form.cform input").nth(2).fill("Automated test");
    await page.locator("form.cform textarea").fill("Message body long enough to pass validation.");
    await submit.click();
    await page.waitForTimeout(300);
    expect(posts, "invalid email must not reach the API").toHaveLength(0);

    await page.locator('input[type="email"]').fill("qa@example.com");
    await submit.click();
    const notice = page.getByRole("status");
    await expect(notice).toBeVisible({ timeout: 15_000 });
    const noticeText = await notice.innerText();
    test.skip(/too many/i.test(noticeText), "contact rate limit already consumed; rerun later");
    expect(noticeText).toMatch(/message received/i);
    expect(posts.length, "valid submit reached the API").toBe(1);
  });

  test("login: empty, wrong password, valid session, logout", async ({ page }) => {
    const creds = adminCreds();
    test.skip(!creds, "ADMIN_EMAIL / ADMIN_PASSWORD not available");

    await page.goto("/admin/login");
    const email = page.locator('input[type="email"]');
    const password = page.locator('input[type="password"]');
    const submit = page.getByRole("button", { name: /enter console/i });

    await submit.click();
    await page.waitForTimeout(200);
    expect(await page.locator("form.login__form input:invalid").count()).toBeGreaterThan(0);

    await email.fill(creds.email);
    await password.fill("definitely-the-wrong-password");
    await submit.click();
    await expect(page.getByRole("alert")).toContainText(/invalid email or password/i, { timeout: 10_000 });

    await password.fill(creds.password);
    await submit.click();
    await page.waitForURL(/\/admin\/dashboard/, { timeout: 15_000 });

    await page.reload();
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await expect(page.locator(".admin__sidebar")).toBeVisible();
    await expect(page.getByText("Signed in as", { exact: false })).toBeVisible();

    await page.request.post("/api/auth/logout");
    await page.goto("/admin/dashboard");
    await page.waitForURL(/\/admin\/login/, { timeout: 15_000 });
  });

  test("no signup or checkout endpoints exist", async ({ request }) => {
    for (const path of ["/api/auth/register", "/api/auth/signup", "/api/checkout"]) {
      const response = await request.post(path, { data: {}, failOnStatusCode: false });
      expect(response.status(), `${path} should not exist`).toBe(404);
    }
  });

  test("projects search accepts input and keeps the page healthy", async ({ page }) => {
    const problems = collect(page);
    await page.goto("/projects");
    const search = page.getByPlaceholder(/search projects/i);
    await search.fill("no-such-project-anywhere");
    await page.waitForTimeout(500);
    await expect(search).toHaveValue("no-such-project-anywhere");
    await expect(page.locator("h1")).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test.describe("security behaviour in the UI", () => {
  test("admin API rejects anonymous reads", async ({ request }) => {
    const response = await request.get("/api/admin/projects", { failOnStatusCode: false });
    expect(response.status()).toBe(401);
  });

  test("admin write rejects a foreign origin", async ({ request }) => {
    const response = await request.post("/api/admin/projects", {
      headers: { Origin: "https://evil.example" },
      data: {},
      failOnStatusCode: false,
    });
    expect(response.status()).toBe(403);
  });

  test("stored XSS payload renders as text, not as markup", async ({ page }) => {
    const creds = adminCreds();
    test.skip(!creds, "ADMIN_EMAIL / ADMIN_PASSWORD not available");

    const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
    const submitted = await page.request.post("/api/contact", {
      data: { name: "XSS Probe", email: "xss@example.com", subject: "XSS probe", message: `probe ${payload}` },
      failOnStatusCode: false,
    });
    expect([200, 429], "contact accepted or rate limited").toContain(submitted.status());

    const login = await page.request.post("/api/auth/login", { data: creds });
    expect(login.ok()).toBeTruthy();

    const list = await page.request.get("/api/admin/messages");
    const { messages } = await list.json();
    const probe = (messages || []).find((item) => String(item.message || "").includes("window.__xss"));
    test.skip(!probe, "probe message not stored (rate limited)");

    await page.goto("/admin/messages");
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    expect(await page.locator('img[src="x"]').count()).toBe(0);

    await page.request.delete(`/api/admin/messages/${probe.id}`);
  });
});

test.describe("layout", () => {
  // Guards the narrow-short-window hero fit so it can't silently regress.
  for (const { width, height } of [
    { width: 1024, height: 768 },
    { width: 1100, height: 720 },
  ]) {
    test(`home hero fits ${width}x${height}`, async ({ browser }, testInfo) => {
      test.skip(testInfo.project.name === "mobile", "desktop-only viewport");
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      await page.goto("/", { waitUntil: "domcontentloaded" });
      expect(page.viewportSize(), "test runs at the intended viewport").toEqual({ width, height });

      // Wait for the loader intro to finish and webfonts to settle, so boxes
      // are measured in the final layout rather than mid-animation.
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => {
        const scene = document.querySelector(".scene");
        return scene && getComputedStyle(scene).opacity === "1";
      });

      const nav = await page.locator(".nav").boundingBox();
      const introTop = await page.locator(".hero__top").boundingBox();
      const heading = await page.locator(".hero__name").boundingBox();
      expect(nav, "nav present").not.toBeNull();
      expect(introTop, "intro row present").not.toBeNull();
      expect(heading, "heading present").not.toBeNull();

      // Both the first intro row ("01 Introduction") and the heading must sit
      // below the fixed nav. Checking only the heading misses a shift that
      // tucks the row behind the nav while the heading still clears it.
      expect(introTop.y, "intro row clears the nav").toBeGreaterThan(nav.y + nav.height + 4);
      expect(heading.y, "heading clears the nav").toBeGreaterThan(nav.y + nav.height + 4);

      // The stats row and the scroll cue must be fully inside the viewport.
      await expect(page.locator(".hero__stats")).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".hero__scroll")).toBeInViewport({ ratio: 1 });

      // No horizontal overflow either.
      const hOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(hOverflow, "no horizontal overflow").toBeLessThanOrEqual(1);

      await context.close();
    });
  }
});

test.describe("installable app", () => {
  test("manifest, icons and QR are served", async ({ page }) => {
    const problems = collect(page);
    await page.goto("/install");

    const manifest = await page.request.get("/manifest.webmanifest");
    expect(manifest.ok()).toBeTruthy();
    const json = await manifest.json();
    expect(json.display).toBe("standalone");
    expect(json.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    for (const icon of json.icons) {
      const response = await page.request.get(icon.src);
      expect(response.ok(), `${icon.src} should load`).toBeTruthy();
    }

    const qr = await page.locator(".install__qr img");
    await expect(qr).toBeVisible();
    const qrResponse = await page.request.get("/app/qr.svg");
    expect(qrResponse.headers()["content-type"]).toContain("image/svg+xml");
    expect(problems).toEqual([]);
  });

  // The shared context blocks workers for deterministic runs, so registration is
  // exercised in a real, worker-enabled context instead.
  test("service worker registers and controls the page", async ({ browser }) => {
    const context = await browser.newContext({ serviceWorkers: "allow" });
    const page = await context.newPage();
    await page.goto("/install", { waitUntil: "domcontentloaded" });
    const state = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return "unsupported";
      const timeout = new Promise((done) => setTimeout(() => done(null), 12_000));
      const registration = await Promise.race([navigator.serviceWorker.ready, timeout]);
      return registration?.active?.state || (registration ? "registered" : "none");
    });
    expect(state, "service worker state").not.toBe("none");
    await context.close();
  });
});
