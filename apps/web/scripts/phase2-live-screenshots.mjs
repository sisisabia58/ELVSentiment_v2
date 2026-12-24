import { chromium } from "playwright";
import { execSync } from "node:child_process";
import path from "node:path";

const MEDIA = "/cursor/stores/bc-fe0800a6-33d8-4b3b-b781-f121d02b165c/media";
const BASE = "http://localhost:43123";
const TOKEN = process.env.PHASE2_SESSION_TOKEN ?? "";
const PROJECT = process.env.PHASE2_PROJECT_ID ?? "";
if (!TOKEN || !PROJECT) {
  throw new Error("PHASE2_SESSION_TOKEN and PHASE2_PROJECT_ID are required");
}
const DASBOR = `${BASE}/dasbor?proyek=${PROJECT}&rentang=7`;

async function shot(page, name) {
  await page.waitForTimeout(2000);
  const file = path.join(MEDIA, name);
  await page.screenshot({ path: file, fullPage: true });
  console.log("saved", file);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
await context.addCookies([{ name: "sm_session", value: TOKEN, domain: "localhost", path: "/" }]);
const page = await context.newPage();

await page.goto(DASBOR, { waitUntil: "networkidle" });
await page.getByLabel("Wawasan narasi").waitFor({ timeout: 60000 });
await page.getByText("Belum ditinjau").waitFor({ timeout: 60000 });
await page.waitForFunction(() => {
  const body = document.querySelector('section[aria-label="Wawasan narasi"] textarea')?.value ?? "";
  return body.includes("+40") && body.includes("5");
});
if ((await page.getByText("Belum ada data.").count()) > 0) {
  throw new Error("Ringkasan shows collection empty state while scored KPIs are visible");
}
await shot(page, "phase2-live-panel.png");

const textarea = page.locator('section[aria-label="Wawasan narasi"] textarea');
await textarea.fill("Edit live tersimpan setelah reload.");
await page.getByRole("button", { name: "Simpan" }).click();
await page.waitForTimeout(2000);
await page.reload({ waitUntil: "networkidle" });
await page.getByLabel("Wawasan narasi").waitFor();
await page.waitForFunction(() => document.querySelector('section[aria-label="Wawasan narasi"] textarea')?.value.includes("Edit live"));
await shot(page, "phase2-live-edit.png");

await page.getByRole("button", { name: "Tandai sudah ditinjau" }).click();
await page.waitForTimeout(2000);
await page.waitForSelector("text=Belum ditinjau", { state: "detached" });
await shot(page, "phase2-live-reviewed.png");

execSync(
  `psql postgresql://ubuntu@127.0.0.1:55441/elv_local -c "update pantau_narratives set status='failed', failure_code='missing_key', edited_body=null, generated_json=null where project_id='${PROJECT}'"`,
  { stdio: "inherit" },
);
await page.reload({ waitUntil: "networkidle" });
await page.getByText("Narasi belum tersedia. Grafik ringkasan tetap menampilkan data terkumpul.").waitFor();
await page.getByText("Tren sentimen").waitFor();
await shot(page, "phase2-live-failed.png");

await browser.close();

// Next.js 16 allows only one `next dev` per app directory; restart without PANTAU_NARRATIVE_ENABLED.
console.log("Flag-off screenshot: stop dev on :43123, restart without PANTAU_NARRATIVE_ENABLED, then restore.");
console.log("See internal/phase-2-result.md for the manual restart sequence used in acceptance.");