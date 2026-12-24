#!/usr/bin/env node
/**
 * Playwright viewport check — no horizontal scroll at 320, 390, 768, 1280 px.
 * Usage: PLAYWRIGHT_STORAGE=path/to/storage.json node scripts/lens-shell-viewports.mjs [baseUrl]
 */
import { chromium } from "playwright";

const widths = [320, 390, 768, 1280];
const paths = ["/dasbor", "/banding", "/laporan", "/sebutan", "/onboarding"];
const baseUrl = process.argv[2] ?? process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:43123";
const storage = process.env.PLAYWRIGHT_STORAGE;

const browser = await chromium.launch();
const context = await browser.newContext(
  storage ? { storageState: storage } : {},
);
const page = await context.newPage();
let failed = false;

for (const path of paths) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) {
      console.error(`horizontal scroll: ${path} @ ${width}px`);
      failed = true;
    }
  }
}

await browser.close();
if (failed) process.exit(1);
console.log("viewport checks passed");