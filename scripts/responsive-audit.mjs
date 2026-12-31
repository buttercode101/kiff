#!/usr/bin/env node
/**
 * Responsive UI audit: opens every page at a spread of widths and reports
 * horizontal overflow, console errors, and elements breaking out of the viewport.
 *
 *   node scripts/responsive-audit.mjs            # against a running server
 *   E2E_BASE=https://kiff-xi.vercel.app node scripts/responsive-audit.mjs
 */
import { chromium } from "playwright-core";

const BASE = (process.env.E2E_BASE || "http://127.0.0.1:3100").replace(/\/$/, "");
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const SIZES = [
  { w: 320, h: 568, name: "tiny-320" },
  { w: 360, h: 740, name: "android-360" },
  { w: 390, h: 844, name: "iphone-390" },
  { w: 430, h: 932, name: "big-phone" },
  { w: 768, h: 1024, name: "tablet" },
  { w: 1024, h: 768, name: "laptop" },
  { w: 1440, h: 900, name: "desktop" },
];
const ROUTES = ["/", "/food", "/weight", "/bp", "/water", "/trends", "/settings", "/privacy"];

const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
let fails = 0;
let checks = 0;

for (const size of SIZES) {
  const context = await browser.newContext({ viewport: { width: size.w, height: size.h }, locale: "en-ZA", timezoneId: "Africa/Johannesburg" });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource.*(401|404|409|429|503)/i.test(m.text())) consoleErrors.push(m.text());
  });
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  // Onboard once for this context so pages render in the normal state.
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  const openBtn = page.getByRole("button", { name: /Open Kiff/i });
  if (await openBtn.count()) {
    await openBtn.click({ timeout: 5000 }).catch(() => {});
  }

  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    const report = await page.evaluate(() => {
      const vw = window.innerWidth;
      const doc = document.documentElement;
      const overflowX = Math.max(0, doc.scrollWidth - vw);
      const offenders = [];
      if (overflowX > 1) {
        for (const el of document.querySelectorAll("body *")) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.right > vw + 2) {
            const cls = typeof el.className === "string" ? el.className.slice(0, 60) : "";
            offenders.push(`${el.tagName.toLowerCase()}.${cls} right=${Math.round(r.right)}`);
            if (offenders.length >= 4) break;
          }
        }
      }
      const interactive = [...document.querySelectorAll("button, a, input, select, textarea, [role=button]")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.height < 28 && el.offsetParent !== null;
        })
        .slice(0, 3)
        .map((el) => `${el.tagName.toLowerCase()}:${(el.textContent || "").trim().slice(0, 24) || el.getAttribute("aria-label") || ""}:${Math.round(el.getBoundingClientRect().height)}px`);
      return { overflowX, offenders, tinyTargets: interactive };
    });
    checks++;
    const ok = report.overflowX <= 1;
    if (!ok) {
      fails++;
      console.log(`FAIL ${size.name} ${route} — overflow ${report.overflowX}px :: ${report.offenders.join(" | ")}`);
    } else {
      console.log(`ok   ${size.name} ${route}${report.tinyTargets.length ? ` (small targets: ${report.tinyTargets.join(", ")})` : ""}`);
    }
  }
  if (consoleErrors.length || pageErrors.length) {
    fails++;
    console.log(`FAIL ${size.name} console/page errors :: ${[...consoleErrors, ...pageErrors].slice(0, 3).join(" | ")}`);
  }
  await context.close();
}

await browser.close();
console.log(`\n${checks} route×size checks, ${fails} issue(s).`);
process.exit(fails ? 1 : 0);
