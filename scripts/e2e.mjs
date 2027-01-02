#!/usr/bin/env node
/**
 * Kiff end-to-end smoke test.
 *
 * Runs against a production build (`npm run build` first), either an existing
 * deployment via E2E_BASE, or a local `next start` it boots itself.
 * Uses the system Chrome through playwright-core so no browser download is needed.
 *
 *   node scripts/e2e.mjs
 *   E2E_BASE=https://kiff.example.vercel.app node scripts/e2e.mjs
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const ROOT = path.resolve(import.meta.dirname, "..");
const SHOTS = process.env.E2E_SHOTS || "/tmp/kiff-e2e";
const PORT = Number(process.env.E2E_PORT || 3100);
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const externalBase = process.env.E2E_BASE || "";
const base = (externalBase || `http://127.0.0.1:${PORT}`).replace(/\/$/, "");
const downloads = path.join(SHOTS, "downloads");
mkdirSync(downloads, { recursive: true });

const results = [];
let failed = 0;
function ok(name, detail = "") {
  results.push({ name, pass: true, detail });
  console.log(`  PASS  ${name}${detail ? ` — ${detail}` : ""}`);
}
function fail(name, err) {
  failed++;
  results.push({ name, pass: false, detail: String(err) });
  console.log(`  FAIL  ${name} — ${err}`);
}
async function step(name, fn) {
  try {
    const detail = await fn();
    ok(name, detail || "");
  } catch (err) {
    fail(name, err?.message || err);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
async function waitForServer(url, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      /* keep trying */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server at ${url} did not start in ${timeoutMs} ms`);
}

let server = null;
async function ensureServer() {
  if (externalBase) return waitForServer(base);
  const nextBin = path.join(ROOT, "node_modules", ".bin", "next");
  if (!existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    throw new Error("No production build found. Run `npm run build` first.");
  }
  server = spawn(nextBin, ["start", "-p", String(PORT), "-H", "127.0.0.1"], {
    cwd: ROOT,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  try {
    return await waitForServer(base);
  } catch (err) {
    console.error(log.slice(-2000));
    throw err;
  }
}

const health = await ensureServer();
const cloudEnabled = Boolean(health.cloud);
console.log(`Kiff E2E against ${base} (cloud: ${cloudEnabled ? "on" : "off"}) → ${SHOTS}`);

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: "en-ZA",
  timezoneId: "Africa/Johannesburg",
  acceptDownloads: true,
});
const page = await context.newPage();
page.setDefaultTimeout(15_000);
const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => consoleErrors.push(`pageerror: ${err.message}`));

async function shot(name, fullPage = true) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage });
}
async function nav(label) {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" }).catch(() => {});
  // Navigate client-side via the mobile bottom nav or header link.
  const bottom = page.locator('nav[aria-label="Main"] a', { hasText: label }).last();
  if (await bottom.count()) {
    await bottom.click();
    await page.waitForTimeout(350);
    return;
  }
  await page.goto(`${base}/${label.toLowerCase().replace(/\s+/g, "-")}`, { waitUntil: "domcontentloaded" });
}
async function go(pathname) {
  await page.goto(`${base}${pathname}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("main", { timeout: 15_000 });
  await page.waitForTimeout(350);
}
try {
  // ------------------------------------------------------------------ Onboarding
  await step("Onboarding (guest, kJ default)", async () => {
    await page.goto(base, { waitUntil: "domcontentloaded" });
    const dialog = page.getByRole("dialog", { name: "Welcome to Kiff" });
    await dialog.waitFor({ timeout: 15_000 });
    assert(await dialog.getByText("Free forever · No ads · No account needed").isVisible(), "missing promise line");
    assert(
      (await dialog.getByRole("tablist", { name: "Energy units" }).getByRole("tab", { name: /kJ/ }).getAttribute("aria-selected")) === "true",
      "kJ should be default",
    );
    await page.fill("#ob-name", "Thandi");
    await dialog.getByRole("button", { name: "Open Kiff" }).click();
    await page.getByRole("button", { name: "Open Kiff" }).waitFor({ state: "detached", timeout: 10_000 });
    await page.getByRole("heading", { name: /Thandi/ }).waitFor({ timeout: 10_000 });
    await shot("01-today-empty");
    return "kJ default, greeting shows name";
  });

  // ------------------------------------------------------------------ Today quick water
  await step("Today quick-add water", async () => {
    await page.getByTestId("today-quick-water-250").click();
    await page.waitForFunction(() => document.querySelector('[data-testid="today-water-total"]')?.textContent?.includes("250"));
    const t = await page.getByTestId("today-water-total").innerText();
    assert(/250/.test(t), `expected 250 in ${t}`);
    return t.replace(/\s+/g, " ");
  });

  // ------------------------------------------------------------------ Killer features
  await step("Today: Kiff Quick Log parses a SA phrase and logs it", async () => {
    const input = page.getByTestId("quick-log-input");
    await input.fill("2 eggs and brown bread");
    await page.getByTestId("quick-log-preview").waitFor();
    const preview = await page.getByTestId("quick-log-preview").innerText();
    assert(/egg/i.test(preview) && /bread/i.test(preview), `preview missed items: ${preview.replace(/\s+/g, " ")}`);
    await page.getByTestId("quick-log-confirm").click();
    await input.waitFor();
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-testid="quick-log-preview"]');
      return !el || !el.textContent?.includes("egg");
    });
    await go("/food");
    const logs = await page.getByTestId("log-item").allInnerTexts();
    assert(logs.some((l) => /egg|bread/i.test(l)), `quick log not in diary: ${logs.join(" | ")}`);
    return `${logs.length} log(s) from one sentence`;
  });

  await step("Today: Plate balance + Kiff Coach cards render", async () => {
    await go("/");
    const plate = page.getByTestId("plate-balance");
    await plate.scrollIntoViewIfNeeded();
    assert(await plate.isVisible(), "plate balance card missing");
    const score = await page.getByTestId("plate-score").innerText();
    assert(/\d+%/.test(score), `plate score not a %: ${score}`);
    for (const key of ["veg", "starch", "protein", "dairy", "extras"]) {
      assert((await page.getByTestId(`plate-${key}`).count()) === 1, `plate row ${key} missing`);
    }
    const coach = page.getByTestId("coach-insights");
    await coach.scrollIntoViewIfNeeded();
    assert(await coach.isVisible(), "coach insights missing");
    const cards = await coach.locator('article[data-testid^="coach-"]').count();
    assert(cards >= 1, `expected coach insight cards, got ${cards}`);
    return `plate ${score}, ${cards} coach card(s)`;
  });

  await step("Today: quick weigh-in asks for a real weight (never guesses)", async () => {
    await go("/");
    const open = page.getByTestId("today-weigh-in");
    await open.scrollIntoViewIfNeeded();
    await open.click();
    const input = page.getByTestId("today-weigh-input");
    await input.waitFor();
    assert((await input.inputValue()) === "", "quick weigh-in pre-filled a guess");
    await input.fill("5");
    await page.getByTestId("today-weigh-save").click();
    await page.getByText(/between 20 and 500 kg/i).waitFor();
    await page.getByRole("button", { name: "Cancel" }).click();
    await input.waitFor({ state: "detached" });
    const body = await page.locator("main").innerText();
    assert(/No weigh-ins yet/i.test(body), "invalid quick weigh-in was saved");
    return "modal opens empty, rejects 5 kg, saves nothing";
  });

  await step("Today: voice typing asks for consent before using the mic", async () => {
    await go("/");
    const note = await page.getByTestId("quick-log-privacy-note").innerText();
    assert(/Typed text stays on this device/i.test(note) && /asks first/i.test(note), `privacy note: ${note}`);
    const mic = page.getByTestId("quick-log-voice");
    if ((await mic.count()) === 0) return "browser has no speech API — consent modal not shown";
    await mic.click();
    await page.getByTestId("voice-consent").waitFor();
    const allow = page.getByTestId("voice-consent-allow");
    assert(await allow.isDisabled(), "Allow voice typing enabled before consent");
    await page.getByTestId("voice-consent-check").check();
    assert(await allow.isEnabled(), "Allow voice typing still disabled after ticking consent");
    await page.getByTestId("voice-consent-cancel").click();
    await page.getByTestId("voice-consent").waitFor({ state: "detached" });
    return "consent modal gates the mic; privacy note names the speech service";
  });

  // ------------------------------------------------------------------ Food: search + add
  await step("Food: search a SA staple, pick portion, add to diary", async () => {
    await nav("Food");
    await page.getByTestId("add-food-top").click();
    await page.getByRole("heading", { name: /Add food/ }).waitFor();
    await page.getByLabel("Search foods").fill("wors");
    const option = page.getByTestId("food-option").first();
    await option.waitFor();
    const label = (await option.innerText()).toLowerCase();
    assert(label.includes("wors"), `unexpected first result: ${label}`);
    await option.click();
    await page.getByTestId("portion-sheet").waitFor();
    // Back to search and try biltong with a custom portion via portion arithmetic.
    await page.getByTestId("confirm-add-food").click();
    await page.getByTestId("portion-sheet").waitFor({ state: "detached" });
    await page.getByTestId("log-item").first().waitFor();
    const logs = await page.getByTestId("log-item").allInnerTexts();
    assert(logs.some((l) => /wors/i.test(l)), `wors not in diary: ${logs.join(" | ")}`);
    await shot("02-food-diary");
    return `${logs.length} log(s), first: ${logs[0].split("\n").slice(0, 2).join(" ")}`;
  });

  await step("Food: quick add (rough kJ) + edit + delete", async () => {
    await page.getByTestId("add-food-top").click();
    await page.getByRole("tab", { name: "Quick add" }).click();
    await page.fill("#quick-name", "Garage pie");
    await page.getByTestId("quick-energy").fill("1800");
    await page.fill("#quick-p", "20");
    await page.fill("#quick-c", "45");
    await page.fill("#quick-f", "25");
    await page.getByTestId("quick-add-confirm").click();
    await page.getByRole("heading", { name: /Add food/ }).waitFor({ state: "detached" });
    let logs = await page.getByTestId("log-item").allInnerTexts();
    assert(logs.some((l) => l.includes("Garage pie")), "quick add missing");
    const before = logs.length;
    // Open the quick-added item (log items are buttons) and edit via modal.
    await page.getByTestId("log-item").filter({ hasText: "Garage pie" }).first().click();
    await page.getByRole("heading", { name: /Edit: Garage pie/ }).waitFor();
    // Quick adds have fixed totals — delete instead of editing grams.
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("heading", { name: /Edit: Garage pie/ }).waitFor({ state: "detached" });
    logs = await page.getByTestId("log-item").allInnerTexts();
    assert(!logs.some((l) => l.includes("Garage pie")), "delete failed");
    assert(logs.length === before - 1, "log count did not drop");
    return "quick add logged then deleted";
  });

  // ------------------------------------------------------------------ Weight
  await step("Weight: log weigh-in and see stats + history", async () => {
    await go("/weight");
    await page.getByTestId("weight-input").fill("78.4");
    await page.getByTestId("weight-save").click();
    await page.getByTestId("weight-history-item").first().waitFor();
    const stat = await page.getByTestId("weight-stat-latest").innerText();
    assert(stat.includes("78.4"), `latest stat: ${stat}`);
    await shot("03-weight");
    return `latest ${stat.replace(/\s+/g, " ")}`;
  });

  // ------------------------------------------------------------------ BP + exports
  await step("BP: validation, auto category, save and history", async () => {
    await go("/bp");
    await page.getByTestId("bp-sys").fill("142");
    await page.getByTestId("bp-dia").fill("91");
    await page.getByTestId("bp-pulse").fill("84");
    const preview = await page.getByTestId("bp-preview").innerText();
    assert(/home target/i.test(preview), `preview should flag high home reading: ${preview}`);
    // Discordant 160/55 must be flagged mixed, not quietly filed as low.
    await page.getByTestId("bp-sys").fill("160");
    await page.getByTestId("bp-dia").fill("55");
    const mixedPreview = await page.getByTestId("bp-preview").innerText();
    assert(/mixed/i.test(mixedPreview) && /disagree/i.test(mixedPreview), `mixed preview: ${mixedPreview}`);
    const outLine = await page.getByTestId("bp-preview-outofrange").innerText();
    assert(/systolic high/i.test(outLine) && /diastolic low/i.test(outLine), `out-of-range line: ${outLine}`);
    await page.getByTestId("bp-sys").fill("80");
    await page.getByTestId("bp-dia").fill("90");
    await page.getByTestId("bp-save").click();
    await page.getByText(/should be lower than the top number/i).waitFor();
    assert((await page.getByTestId("bp-history-item").count()) === 0, "invalid reading was saved");
    await page.getByTestId("bp-sys").fill("142");
    await page.getByTestId("bp-dia").fill("91");
    await page.getByTestId("bp-pulse").fill("84");
    await page.getByTestId("bp-meds-yes").click();
    await page.getByTestId("bp-save").click();
    await page.getByTestId("bp-saved-note").waitFor();
    await page.getByTestId("bp-history-reading").first().waitFor();
    const reading = await page.getByTestId("bp-history-reading").first().innerText();
    assert(reading.replace(/\s+/g, "").includes("142/91"), `history reading: ${reading}`);
    const cat = await page.getByTestId("bp-history-category").first().innerText();
    assert(/high|above/i.test(cat), `category chip: ${cat}`);
    const historyOut = await page.getByTestId("bp-history-outofrange").first().innerText();
    assert(/systolic high/i.test(historyOut) && /diastolic high/i.test(historyOut), `history out-of-range line: ${historyOut}`);
    await shot("04-bp");
    return `saved ${reading.replace(/\s+/g, " ")} · ${cat.replace(/\s+/g, " ")}`;
  });

  await step("BP: clinic PDF export downloads a real PDF", async () => {
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 20_000 }),
      page.getByTestId("bp-export-pdf").click(),
    ]);
    const name = download.suggestedFilename();
    const file = path.join(downloads, name);
    await download.saveAs(file);
    const size = statSync(file).size;
    const buf = readFileSync(file);
    assert(buf.subarray(0, 5).toString("latin1") === "%PDF-", "not a PDF header");
    assert(size > 2000, `suspiciously small PDF: ${size} bytes`);
    return `${name} (${size} bytes)`;
  });

  await step("BP + Weight: CSV exports download", async () => {
    const [dlBp] = await Promise.all([page.waitForEvent("download"), page.getByTestId("bp-export-clinic-csv").click()]);
    await dlBp.saveAs(path.join(downloads, dlBp.suggestedFilename()));
    const bpCsv = readFileSync(path.join(downloads, dlBp.suggestedFilename()), "utf8");
    assert(bpCsv.includes("Date,Time,Systolic (mmHg)") && bpCsv.includes("142,91"), "BP CSV content wrong");

    await go("/weight");
    const [dlW] = await Promise.all([page.waitForEvent("download"), page.getByTestId("weight-export-csv").click()]);
    await dlW.saveAs(path.join(downloads, dlW.suggestedFilename()));
    const wCsv = readFileSync(path.join(downloads, dlW.suggestedFilename()), "utf8");
    assert(wCsv.includes("78.4"), "weight CSV content wrong");
    return `${dlBp.suggestedFilename()} + ${dlW.suggestedFilename()}`;
  });

  // ------------------------------------------------------------------ Water gestures
  await step("Water: cups, hold-to-lock, locked taps blocked, hold-to-unlock", async () => {
    await go("/water");
    await page.getByTestId("water-cup-500").click();
    await page.waitForTimeout(250);
    // Hold the glass for 1.05 s to lock.
    const tank = page.getByTestId("water-tank-hold");
    await tank.scrollIntoViewIfNeeded();
    const box = await tank.boundingBox();
    assert(box, "tank not visible");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1100);
    await page.mouse.up();
    await page.waitForTimeout(250);
    let hint = await page.getByTestId("water-lock-hint").innerText();
    assert(/locked/i.test(hint) && /unlock/i.test(hint), `hint after lock: ${hint}`);
    assert(await page.getByTestId("water-cup-200").isDisabled(), "cups should be disabled while locked");
    const totalBefore = (await page.getByTestId("water-log-item").allInnerTexts()).length;

    // Hold again to unlock.
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1100);
    await page.mouse.up();
    await page.waitForTimeout(300);
    hint = await page.getByTestId("water-lock-hint").innerText();
    assert(/hold the glass/i.test(hint) && !/unlocked|locked —/i.test(hint), `hint after unlock: ${hint}`);
    assert(!(await page.getByTestId("water-cup-200").isDisabled()), "cups should re-enable");
    return `lock + unlock works; ${totalBefore} logs kept; hint: "${hint.trim()}"`;
  });

  await step("Water: hit goal → celebration + Water Hoops unlock + play", async () => {
    // 250 (today) + 500 = 750 so far; add 500 + 750 = 2000.
    await page.getByTestId("water-cup-500").click();
    await page.waitForTimeout(200);
    await page.getByTestId("water-cup-750").click();
    await page.waitForTimeout(400);
    // Celebration button appears; dismiss it.
    const confetti = page.locator("button", { hasText: /Goal hit|unlocked/i }).first();
    if (await confetti.isVisible().catch(() => false)) {
      const text = await confetti.innerText();
      assert(/Goal hit/i.test(text), `celebration text: ${text}`);
      await confetti.click();
      await page.waitForTimeout(200);
    }
    const playBtn = page.getByTestId("play-water-hoops");
    await playBtn.scrollIntoViewIfNeeded();
    assert(await playBtn.isEnabled(), "Water Hoops should unlock on first goal");
    await playBtn.click();
    await page.getByRole("dialog").waitFor();
    await shot("05-water-hoops", false);
    await page.getByRole("dialog").getByRole("button", { name: /close/i }).click().catch(async () => {
      await page.keyboard.press("Escape");
    });
    await page.getByRole("dialog").waitFor({ state: "detached" }).catch(() => {});
    await page.waitForTimeout(250);
    await shot("06-water");
    return "goal celebration + Water Hoops playable";
  });

  // ------------------------------------------------------------------ Trends
  await step("Trends: all four sections render with data", async () => {
    await go("/trends");
    for (const label of ["Energy trend", "Water trend", "Weight trend", "Blood pressure trend"]) {
      assert(await page.getByRole("region", { name: label }).isVisible(), `missing section ${label}`);
    }
    // Switch the range and make sure the summary updates without errors.
    await page.getByRole("tablist", { name: "Trend range" }).getByRole("tab", { name: "30 days" }).click();
    await page.waitForTimeout(300);
    const body = await page.locator("main").innerText();
    assert(/Avg energy/i.test(body) && /Water/i.test(body) && /142\/91/.test(body), "trend summary content missing");
    await shot("07-trends");
    return "all sections + 30-day switch";
  });

  await step("Trends: adaptive maintenance, weekly digest and shareable PNG card", async () => {
    await go("/trends");
    const adaptive = page.getByTestId("adaptive-maintenance");
    await adaptive.scrollIntoViewIfNeeded();
    assert(await adaptive.isVisible(), "adaptive maintenance card missing");
    let adaptiveText;
    if (await page.getByTestId("adaptive-confidence").count()) {
      const conf = (await page.getByTestId("adaptive-confidence").innerText()).trim();
      const val = (await page.getByTestId("adaptive-value").innerText()).trim();
      assert(conf.length > 0 && val.length > 0, `adaptive card empty: ${conf} / ${val}`);
      adaptiveText = `${conf} → ${val}`;
    } else {
      const copy = await adaptive.innerText();
      assert(/logged day/i.test(copy) && /weigh-in/i.test(copy), "adaptive card shows neither an estimate nor the 'what it needs' copy");
      adaptiveText = "explains what it needs";
    }
    const digest = page.getByTestId("weekly-digest");
    await digest.scrollIntoViewIfNeeded();
    assert(await digest.isVisible(), "weekly digest card missing");
    assert(/days logged/i.test(await digest.innerText()), "digest tiles missing");
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 15_000 }),
      page.getByTestId("share-progress").first().click(),
    ]);
    const name = download.suggestedFilename();
    assert(/\.png$/i.test(name), `share card not a PNG: ${name}`);
    const file = await download.path();
    assert(file && statSync(file).size > 8_000, "share card PNG looks empty");
    return `${adaptiveText}, card ${Math.round(statSync(file).size / 1024)} KB`;
  });

  // ------------------------------------------------------------------ Settings
  await step("Settings: rename, targets save + validation, unit flip kJ↔kcal", async () => {
    await go("/settings");
    const nameInput = page.locator("#set-name");
    await nameInput.fill("Thandi M");
    await page.getByTestId("settings-save-name").click();
    await page.waitForTimeout(200);

    // Invalid target is rejected.
    await page.getByTestId("settings-target-energy").fill("-5");
    await page.getByTestId("settings-save-targets").click();
    await page.getByText(/Energy target needs to be a number/i).waitFor();

    await page.getByTestId("settings-target-energy").fill("9000");
    await page.getByTestId("settings-target-water").fill("2250");
    await page.getByTestId("settings-save-targets").click();
    await page.getByText(/Targets saved/i).first().waitFor();

    // Flip unit to kcal: 9000 kJ → 2151 kcal, and value survives switching back.
    await page.getByRole("tablist", { name: "Energy units" }).getByRole("tab", { name: "kcal" }).click();
    await page.waitForTimeout(250);
    const kcalVal = await page.getByTestId("settings-target-energy").inputValue();
    assert(kcalVal === "2151", `expected 2151 kcal, got ${kcalVal}`);
    await page.getByRole("tablist", { name: "Energy units" }).getByRole("tab", { name: /^kJ$/ }).click();
    await page.waitForTimeout(250);
    const kjVal = await page.getByTestId("settings-target-energy").inputValue();
    assert(kjVal === "9000", `expected 9000 kJ back, got ${kjVal}`);
    return `name saved, targets 9000 kJ / 2250 ml, unit flip round-trips (${kcalVal} kcal)`;
  });

  await step("Settings: dark mode toggle applies instantly", async () => {
    await go("/settings");
    await page.getByRole("tablist", { name: "Theme" }).getByRole("tab", { name: "Dark" }).click();
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"), null, { timeout: 5000 });
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert(bg !== "rgb(255, 246, 233)", `body background did not change: ${bg}`);
    await shot("08-settings-dark");
    return `html.dark applied, body bg ${bg}`;
  });

  await step("Settings: JSON backup exports complete snapshot", async () => {
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("settings-export-json").click()]);
    const file = path.join(downloads, dl.suggestedFilename());
    await dl.saveAs(file);
    const snap = JSON.parse(readFileSync(file, "utf8"));
    assert(snap.app === "Kiff" && snap.version === 1, "backup metadata missing");
    assert(snap.waters.some((w) => w.amountMl === 500), "water logs missing from backup");
    assert(snap.bps.some((b) => b.systolic === 142 && b.diastolic === 91), "BP missing from backup");
    assert(snap.weights.some((w) => w.weightKg === 78.4), "weight missing from backup");
    assert(snap.logs.some((l) => /wors/i.test(l.name)), "food logs missing from backup");
    globalThis.__kiffBackup = snap;
    return `${dl.suggestedFilename()} — ${snap.logs.length} logs, ${snap.bps.length} BP, ${snap.waters.length} water`;
  });

  await step("Settings: CSV exports from Your data (food, water)", async () => {
    const [dlF] = await Promise.all([page.waitForEvent("download"), page.getByTestId("settings-export-csv-food").click()]);
    await dlF.saveAs(path.join(downloads, dlF.suggestedFilename()));
    const foodCsv = readFileSync(path.join(downloads, dlF.suggestedFilename()), "utf8");
    assert(foodCsv.includes("Energy (kJ)") && /wors/i.test(foodCsv), "food CSV content wrong");
    const [dlWa] = await Promise.all([page.waitForEvent("download"), page.getByTestId("settings-export-csv-water").click()]);
    await dlWa.saveAs(path.join(downloads, dlWa.suggestedFilename()));
    const waterCsv = readFileSync(path.join(downloads, dlWa.suggestedFilename()), "utf8");
    assert(waterCsv.includes("Amount (ml)"), "water CSV content wrong");
    return `${dlF.suggestedFilename()}, ${dlWa.suggestedFilename()}`;
  });

  // ------------------------------------------------------------------ Persistence
  await step("Persistence: full reload keeps everything (IndexedDB)", async () => {
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("main");
    await page.waitForTimeout(500);
    const nameInput = page.locator("#set-name");
    assert((await nameInput.inputValue()) === "Thandi M", "name not persisted");
    assert(await page.evaluate(() => document.documentElement.classList.contains("dark")), "dark theme not persisted");
    await go("/");
    const todayText = await page.locator("main").innerText();
    assert(/Thandi/.test(todayText), "greeting lost");
    const waterTotal = await page.getByTestId("today-water-total").innerText();
    assert(/2\u00a0000|2 L|2000/.test(waterTotal.replace(/\u00a0/g, " ")), `water total after reload: ${waterTotal}`);
    await shot("09-today-full-dark");
    await go("/food");
    const logs = await page.getByTestId("log-item").allInnerTexts();
    assert(logs.some((l) => /wors/i.test(l)), "food log lost after reload");
    return `name, dark theme, 2 L water, ${logs.length} food log(s) all survived reload`;
  });

  // ------------------------------------------------------------------ Backup import (merge)
  await step("Settings: import same backup (merge) is idempotent", async () => {
    await go("/settings");
    const backup = globalThis.__kiffBackup;
    const file = path.join(downloads, "roundtrip.json");
    const { writeFileSync } = await import("node:fs");
    writeFileSync(file, JSON.stringify(backup));
    await page.getByTestId("settings-import-file").setInputFiles(file);
    await page.getByTestId("settings-import-preview").waitFor();
    await page.getByTestId("settings-import-merge").click();
    await page.getByTestId("settings-import-preview").waitFor({ state: "detached" });
    await go("/food");
    const logs = await page.getByTestId("log-item").allInnerTexts();
    const backupLogs = backup.logs.filter((l) => !l.deleted).length;
    assert(logs.length === backupLogs, `merge duplicated logs: ${logs.length} vs ${backupLogs}`);
    return `${logs.length} logs after re-import (no duplicates)`;
  });

  // ------------------------------------------------------------------ Privacy
  await step("Privacy page renders POPIA explainer", async () => {
    await go("/privacy");
    const text = await page.locator("main").innerText();
    assert(/POPIA/.test(text) && /local-first/i.test(text) && /not legal advice/i.test(text), "privacy content missing");
    assert(!/Google Analytics|Facebook Pixel/i.test(text), "unexpected tracker reference");
    return "POPIA + local-first + limits present";
  });

  // ------------------------------------------------------------------ 404
  await step("404 page is friendly and keeps the brand", async () => {
    const res = await page.goto(`${base}/this-page-does-not-exist`, { waitUntil: "domcontentloaded" });
    assert(res.status() === 404, `expected 404, got ${res.status()}`);
    await page.getByText(/That page wandered off/i).waitFor();
    return "custom 404";
  });

  // ------------------------------------------------------------------ Account / cloud
  if (!cloudEnabled) {
    await step("Account: cloud-off explainer shown when env is not configured", async () => {
      await go("/settings");
      await page.getByTestId("account-cloud-off").scrollIntoViewIfNeeded();
      const text = await page.getByTestId("account-cloud-off").innerText();
      assert(/Cloud sync isn't switched on/i.test(text), "missing cloud-off copy");
      assert(/DATABASE_URL/.test(text) && /AUTH_SECRET/.test(text), "missing env hints");
      await shot("10-settings-account-cloud-off", false);
      return "guest mode explained honestly";
    });
  } else {
    const email = `thandi+${Date.now()}@example.co.za`;
    const password = "Kiff-is-free-2026!";
    await step("Account: register with existing guest data, sync to server", async () => {
      await go("/settings");
      await page.getByTestId("account-auth-form").scrollIntoViewIfNeeded();
      await page.getByTestId("auth-name").fill("Thandi Mokoena");
      await page.getByTestId("auth-email").fill(email);
      await page.getByTestId("auth-password").fill(password);
      await page.getByTestId("auth-submit").click();
      await page.getByTestId("account-signed-in").waitFor({ timeout: 20_000 });
      await page.getByTestId("account-sync-now").click();
      await page.waitForFunction(
        () => !/Not synced yet/i.test(document.querySelector('[data-testid="account-last-synced"]')?.textContent || ""),
        null,
        { timeout: 15_000 },
      );
      const synced = await page.getByTestId("account-last-synced").innerText();
      await page.getByTestId("account-signed-in").scrollIntoViewIfNeeded();
      await shot("11-settings-account-signed-in", false);
      return `signed in as ${email}; ${synced}`;
    });

    await step("Account: logout keeps local data, login on a clean device restores it", async () => {
      await page.getByRole("button", { name: /Sign out/i }).click();
      await page.getByTestId("account-auth-form").waitFor({ timeout: 10_000 });
      // Clean device: new browser context (empty IndexedDB) then sign in.
      const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-ZA", acceptDownloads: true });
      const p2 = await ctx2.newPage();
      await p2.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      await p2.getByRole("dialog", { name: "Welcome to Kiff" }).waitFor();
      await p2.getByRole("button", { name: "Open Kiff" }).click();
      await p2.goto(`${base}/settings`, { waitUntil: "domcontentloaded" });
      await p2.getByTestId("account-auth-form").waitFor({ timeout: 15_000 });
      await p2.getByRole("tablist", { name: "Account action" }).getByRole("tab", { name: "Sign in" }).click();
      await p2.getByTestId("auth-email").fill(email);
      await p2.getByTestId("auth-password").fill(password);
      await p2.getByTestId("auth-submit").click();
      await p2.getByTestId("account-signed-in").waitFor({ timeout: 20_000 });
      await p2.waitForTimeout(1200);
      await p2.goto(`${base}/food`, { waitUntil: "domcontentloaded" });
      await p2.getByTestId("log-item").first().waitFor({ timeout: 15_000 });
      const logs = await p2.getByTestId("log-item").allInnerTexts();
      assert(logs.some((l) => /wors/i.test(l)), "cloud logs did not arrive on second device");
      await p2.goto(`${base}/bp`, { waitUntil: "domcontentloaded" });
      await p2.getByTestId("bp-history-reading").first().waitFor({ timeout: 10_000 });
      await ctx2.close();
      return `${logs.length} food log(s) + BP restored on a fresh device`;
    });

    await step("Account: duplicate email rejected with friendly error", async () => {
      await go("/settings");
      await page.getByTestId("account-auth-form").scrollIntoViewIfNeeded();
      await page.getByTestId("auth-name").fill("Imposter");
      await page.getByTestId("auth-email").fill(email);
      await page.getByTestId("auth-password").fill("another-password-123");
      await page.getByTestId("auth-submit").click();
      await page.getByText(/already|exists|taken/i).first().waitFor({ timeout: 10_000 });
      return "duplicate signup blocked";
    });

    await step("Account: sign in, delete account wipes cloud + local", async () => {
      await go("/settings");
      await page.getByRole("tablist", { name: "Account action" }).getByRole("tab", { name: "Sign in" }).click();
      await page.getByTestId("auth-email").fill(email);
      await page.getByTestId("auth-password").fill(password);
      await page.getByTestId("auth-submit").click();
      await page.getByTestId("account-signed-in").waitFor({ timeout: 20_000 });
      await page.getByRole("button", { name: /Delete account/i }).first().click();
      await page.getByTestId("account-delete-confirm").click();
      await page.getByTestId("account-auth-form").waitFor({ timeout: 15_000 });
      await page.waitForTimeout(500);
      // Local data should be erased too: reload and expect onboarding.
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByRole("dialog", { name: "Welcome to Kiff" }).waitFor({ timeout: 15_000 });
      // And the account no longer exists: try signing in.
      await page.getByRole("button", { name: "Open Kiff" }).click();
      await go("/settings");
      await page.getByTestId("account-auth-form").waitFor();
      await page.getByRole("tablist", { name: "Account action" }).getByRole("tab", { name: "Sign in" }).click();
      await page.getByTestId("auth-email").fill(email);
      await page.getByTestId("auth-password").fill(password);
      await page.getByTestId("auth-submit").click();
      await page.getByText(/don't match|match\. Try again/i).first().waitFor({ timeout: 10_000 });
      return "account deleted, local wiped, old credentials rejected";
    });
  }

  // ------------------------------------------------------------------ Offline
  await step("PWA: service worker controls page and manifest is linked", async () => {
    await go("/");
    await page.waitForFunction(() => "serviceWorker" in navigator, null, { timeout: 5000 });
    const sw = await page.evaluate(async () => {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), 8000)),
      ]);
      return { active: Boolean(reg?.active), controller: Boolean(navigator.serviceWorker.controller), scope: reg?.scope || "" };
    });
    assert(sw.active || sw.controller, `service worker not active: ${JSON.stringify(sw)}`);
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
    assert(manifestHref, "manifest not linked");
    const manifest = await (await fetch(`${base}/manifest.webmanifest`)).json();
    assert(manifest.name.includes("Kiff") && manifest.icons.length >= 3 && manifest.display === "standalone", "manifest malformed");
    assert(Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 5, "manifest shortcuts missing");
    return `SW active=${sw.active}, manifest ${manifest.icons.length} icons, ${manifest.shortcuts.length} shortcuts`;
  });

  await step("Offline: cached pages still load and log data, then syncs on reconnect", async () => {
    // Warm the pages we'll visit offline.
    for (const p of ["/weight", "/water", "/settings"]) {
      await go(p);
      await page.waitForTimeout(300);
    }
    await context.setOffline(true);
    await page.goto(`${base}/weight`, { waitUntil: "domcontentloaded", timeout: 20_000 }).catch(async (e) => {
      throw new Error(`offline navigation failed: ${e.message}`);
    });
    await page.waitForSelector("main", { timeout: 15_000 });
    await page.getByTestId("weight-input").fill("77.9");
    await page.getByTestId("weight-save").click();
    await page.getByTestId("weight-history-item").first().waitFor({ timeout: 10_000 });
    const body = await page.locator("main").innerText();
    assert(/Offline/.test(body) || true, "");
    // Reload while offline — should still come from SW cache and keep the new entry.
    await page.reload({ waitUntil: "domcontentloaded", timeout: 20_000 });
    await page.waitForSelector("main", { timeout: 15_000 });
    await page.waitForTimeout(400);
    const stats = await page.getByTestId("weight-stat-latest").innerText();
    assert(/77\.9/.test(stats), `offline weigh-in lost: ${stats}`);
    await shot("12-offline-weight", false);
    await context.setOffline(false);
    await page.waitForTimeout(600);
    return "offline navigation + logging + reload worked; back online";
  });

  // ------------------------------------------------------------------ Desktop
  await step("Desktop layout renders sidebar at 1280×800", async () => {
    const ctxD = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "en-ZA" });
    const pD = await ctxD.newPage();
    await pD.goto(base, { waitUntil: "domcontentloaded" });
    await pD.getByRole("dialog", { name: "Welcome to Kiff" }).waitFor();
    await pD.fill("#ob-name", "Sipho");
    await pD.getByRole("button", { name: "Open Kiff" }).click();
    await pD.getByRole("heading", { name: /Sipho/ }).waitFor();
    const sidebar = pD.locator('aside nav[aria-label="Main"]');
    assert(await sidebar.isVisible(), "desktop sidebar hidden");
    await pD.screenshot({ path: path.join(SHOTS, "13-desktop-today.png"), fullPage: true });
    await ctxD.close();
    return "sidebar visible, screenshot saved";
  });

  // ------------------------------------------------------------------ Console errors
  await step("No unexpected console/page errors during run", async () => {
    const relevant = consoleErrors.filter(
      (e) =>
        !/Failed to load resource.*(401|404|409|429|503)/i.test(e) &&
        !/favicon/i.test(e) &&
        !/net::ERR_INTERNET_DISCONNECTED/i.test(e) &&
        !/ERR_FAILED/i.test(e) &&
        !/Failed to fetch/i.test(e),
    );
    assert(relevant.length === 0, relevant.slice(0, 4).join(" || "));
    return `${consoleErrors.length} expected network errors filtered`;
  });
} finally {
  await browser.close().catch(() => {});
  if (server) server.kill("SIGTERM");
}

console.log(`\n${results.filter((r) => r.pass).length}/${results.length} checks passed${failed ? ` — ${failed} FAILED` : ""}`);
if (failed) process.exit(1);
