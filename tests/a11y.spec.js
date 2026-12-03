import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { ROUTES } from "./config.mjs";

const AUDITED = ROUTES.filter((route) => route !== "/this-route-does-not-exist");

for (const route of AUDITED) {
  test(`axe + layout audit: ${route}`, async ({ page }, testInfo) => {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(900);

    // 1. WCAG A/AA violations.
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const summary = violations.map(
      (violation) =>
        `${violation.impact || "unknown"} · ${violation.id} · ${violation.nodes.length} node(s) · ${violation.help} :: ${violation.nodes
          .slice(0, 4)
          .map((node) => node.target.join(" "))
          .join(" | ")}`,
    );
    testInfo.annotations.push({ type: "axe", description: summary.length ? summary.join(" | ") : "clean" });
    expect(summary, `axe violations on ${route}`).toEqual([]);

    // 2. Horizontal overflow.
    const layout = await page.evaluate(() => {
      const viewport = document.documentElement.clientWidth;
      const tooWide = [];
      for (const element of document.querySelectorAll("body *")) {
        if (element.closest('[aria-hidden="true"]')) continue;
        const rect = element.getBoundingClientRect();
        if (rect.width > viewport + 1) {
          tooWide.push(`${element.tagName.toLowerCase()}.${String(element.className).slice(0, 40)} = ${Math.round(rect.width)}px`);
        }
      }
      return {
        viewport,
        scrollWidth: document.documentElement.scrollWidth,
        tooWide: tooWide.slice(0, 5),
      };
    });
    expect(layout.scrollWidth, `page scrolls horizontally on ${route}`).toBeLessThanOrEqual(layout.viewport + 1);
    expect(layout.tooWide, `elements wider than the viewport on ${route}`).toEqual([]);

    // 3. Images carry alt text.
    const imagesWithoutAlt = await page.$$eval("img", (images) =>
      images.filter((image) => !image.hasAttribute("alt")).map((image) => image.getAttribute("src")),
    );
    expect(imagesWithoutAlt, `images without alt on ${route}`).toEqual([]);

    // 4. Every form control has an accessible label.
    const unlabeled = await page.evaluate(() => {
      const controls = [...document.querySelectorAll("input:not([type=hidden]), textarea, select")];
      const name = (element) => {
        // Controls hidden from the accessibility tree (e.g. the contact honeypot)
        // are intentionally unlabelled and must not be flagged.
        if (element.closest('[aria-hidden="true"]') || element.tabIndex === -1 || element.offsetParent === null) return true;
        if (element.getAttribute("aria-label")) return true;
        if (element.getAttribute("aria-labelledby")) return true;
        if (element.closest("label")) return true;
        const id = element.id;
        return Boolean(id && document.querySelector(`label[for="${CSS.escape(id)}"]`));
      };
      return controls.filter((element) => !name(element)).map((element) => `${element.tagName.toLowerCase()}[name=${element.getAttribute("name") || "?"}]`);
    });
    expect(unlabeled, `unlabeled form controls on ${route}`).toEqual([]);
  });
}

test("keyboard: first Tab shows a visible focus ring", async ({ page }, testInfo) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  await page.keyboard.press("Tab");
  const focus = await page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    const style = getComputedStyle(element);
    return {
      tag: element.tagName,
      text: (element.textContent || "").trim().slice(0, 30),
      ring: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0,
      shadow: style.boxShadow !== "none",
    };
  });
  expect(focus, "Tab must move focus into the page").not.toBeNull();
  expect(focus.ring || focus.shadow, "focused element needs a visible ring").toBeTruthy();

  const skipLink = await page.$('a[href="#main"], a[href="#content"], .skip-link');
  testInfo.annotations.push({
    type: "skip-link",
    description: skipLink ? "present" : "missing — keyboard users must tab through the whole nav on every page",
  });
});

test("reduced motion is honoured", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const journey = await page.locator(".journey").getAttribute("class");
  testInfo.annotations.push({ type: "journey-class", description: journey || "none" });
  expect(journey).toContain("is-static");
});
