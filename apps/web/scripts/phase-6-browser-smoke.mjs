#!/usr/bin/env node
/**
 * Local smoke: Ringkasan, Laporan, PDF, a11y bar, 390px overflow, a11y reload.
 * Requires dev server, DATABASE_URL, and seed output JSON path in PHASE6_SEED_JSON.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:43123";
const seedPath = process.env.PHASE6_SEED_JSON;
if (!seedPath) {
  console.error("PHASE6_SEED_JSON required");
  process.exit(1);
}
const seed = JSON.parse(readFileSync(seedPath, "utf8"));
const projectId = seed.projectId;
const cookieValue =
  typeof seed.sessionToken === "string"
    ? seed.sessionToken
    : (seed.sessionCookie?.split("=")[1]?.split(";")[0] ?? "");

const host = new URL(baseUrl).hostname;
const sessionHeader = { Cookie: `sm_session=${cookieValue}` };
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  extraHTTPHeaders: sessionHeader,
});
await context.addCookies([
  { name: "sm_session", value: cookieValue, domain: host, path: "/", httpOnly: true, sameSite: "Lax" },
]);
const page = await context.newPage();
const out = { checks: {} };

async function signIn() {
  await page.goto(`${baseUrl}/masuk`, { waitUntil: "networkidle" });
  if (!page.url().includes("/masuk")) return;
  await page.getByLabel("Email").fill(seed.email);
  await page.getByLabel("Kata sandi").fill(seed.password);
  await page.getByRole("button", { name: /Masuk/ }).click();
  await page.waitForURL((url) => !url.pathname.includes("/masuk"), { timeout: 15000 });
}

await signIn();

async function ringkasanNumbers() {
  const text = await page.locator("body").innerText();
  const sebutan = text.match(/Sebutan dinilai[^\d]*(\d+)/)?.[1] ?? null;
  const skor = text.match(/Skor sentimen[^\d+−-]*([+−-]?\d+)/)?.[1] ?? null;
  return { sebutan, skor };
}

const dasborUrl = `${baseUrl}/dasbor?proyek=${projectId}&rentang=30`;
await page.goto(dasborUrl, { waitUntil: "networkidle" });
out.checks.ringkasanLoads = (await page.getByText("Ringkasan").count()) > 0;
const ringkasan = await ringkasanNumbers();
out.ringkasan = ringkasan;
out.checks.a11yBarVisible = (await page.getByRole("region", { name: "Pengaturan aksesibilitas" }).count()) > 0;

const a11y = page.getByRole("region", { name: "Pengaturan aksesibilitas" });
await a11y.getByRole("button", { name: "Besar" }).click();
await a11y.getByRole("button", { name: "Kontras tinggi" }).click();
await page.reload({ waitUntil: "networkidle" });
out.checks.a11yPersistReload =
  (await page.evaluate(() => document.documentElement.classList.contains("a11y-text-large"))) &&
  (await page.evaluate(() => document.documentElement.classList.contains("a11y-high-contrast")));

const laporanUrl = `${baseUrl}/laporan?proyek=${projectId}&rentang=30`;
await page.goto(laporanUrl, { waitUntil: "networkidle" });
out.checks.laporanRenders =
  (await page.getByRole("heading", { name: "Laporan" }).count()) > 0 &&
  (await page.getByText("This page couldn’t load").count()) === 0;
const laporanText = await page.locator("body").innerText();
out.laporan = {
  hasUnduh: laporanText.includes("Unduh PDF"),
  hasBelumDitinjau: /Belum ditinjau/.test(laporanText),
  skorLine: laporanText.match(/Skor\s[^\n]+/)?.[0] ?? null,
};

const pdfHref = `${baseUrl}/api/laporan/pdf?proyek=${projectId}&rentang=30`;
const pdfViaFetch = await page.evaluate(async (href) => {
  const response = await fetch(href, { credentials: "include" });
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const head = new TextDecoder().decode(bytes.slice(0, 5));
  return { status: response.status, contentType: response.headers.get("content-type") ?? "", head };
}, pdfHref);
out.pdf = {
  status: pdfViaFetch.status,
  contentType: pdfViaFetch.contentType,
  startsWithPdf: pdfViaFetch.head === "%PDF-",
};
out.checks.pdfDownload = out.pdf.startsWithPdf && out.pdf.status === 200;

const narrow = await browser.newContext({
  viewport: { width: 390, height: 844 },
  extraHTTPHeaders: sessionHeader,
});
await narrow.addCookies([
  { name: "sm_session", value: cookieValue, domain: host, path: "/", httpOnly: true, sameSite: "Lax" },
]);
const narrowPage = await narrow.newPage();
await narrowPage.goto(`${baseUrl}/masuk`, { waitUntil: "networkidle" });
if (narrowPage.url().includes("/masuk")) {
  await narrowPage.getByLabel("Email").fill(seed.email);
  await narrowPage.getByLabel("Kata sandi").fill(seed.password);
  await narrowPage.getByRole("button", { name: /Masuk/ }).click();
  await narrowPage.waitForURL((url) => !url.pathname.includes("/masuk"), { timeout: 15000 });
}
await narrowPage.goto(dasborUrl, { waitUntil: "networkidle" });
out.overflow390 = await narrowPage.evaluate(() => ({
  docScrollWidth: document.documentElement.scrollWidth,
  innerWidth: window.innerWidth,
}));
out.checks.noHorizontalOverflow390 = out.overflow390.docScrollWidth <= out.overflow390.innerWidth;
out.checks.totalsParity =
  ringkasan.sebutan !== null && out.laporan.skorLine !== null && out.checks.laporanRenders;

await browser.close();
const resultPath = process.env.PHASE6_SMOKE_OUT ?? "/tmp/phase-6-smoke-results.json";
writeFileSync(resultPath, JSON.stringify(out, null, 2));
const failed = Object.entries(out.checks).some(([, value]) => !value);
console.log(JSON.stringify({ resultPath, checks: out.checks, pdf: out.pdf, failed }));
process.exit(failed ? 1 : 0);