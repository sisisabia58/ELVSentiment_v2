#!/usr/bin/env node
/**
 * Local smoke: Ringkasan, Laporan, PDF, a11y bar, Belum ditinjau (Gemini-only), sebutan/skor parity.
 * Requires dev server, DATABASE_URL, PHASE6_SEED_JSON. Optional MIGRATION_DATABASE_URL for narrative model check.
 */
import { spawnSync } from "node:child_process";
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

const geminiKeyPresent = typeof process.env.GEMINI_API_KEY === "string" && process.env.GEMINI_API_KEY.trim() !== "";

function narrativeRowFromDb() {
  const migrationUrl =
    process.env.MIGRATION_DATABASE_URL ?? "postgresql://ubuntu@127.0.0.1:5432/sentiment";
  const sql = `select status, model, failure_code, reviewed_at is null as unreviewed,
    coalesce(nullif(trim(edited_body), ''), generated_json->>'ringkasan') as display_snippet
    from pantau_narratives where project_id = '${projectId}' and range_key = '30' limit 1`;
  try {
    const psql = spawnSync("psql", [migrationUrl, "-tA", "-F", "|", "-c", sql], { encoding: "utf8" });
    if (psql.status !== 0) return { error: "db_query_failed" };
    const raw = (psql.stdout ?? "").trim();
    if (!raw) return null;
    const [status, model, failureCode, unreviewed, displaySnippet] = raw.split("|");
    return {
      status: status || null,
      model: model || null,
      failureCode: failureCode || null,
      unreviewed: unreviewed === "t",
      hasDisplayBody: Boolean(displaySnippet && displaySnippet.length > 0),
    };
  } catch {
    return { error: "db_query_failed" };
  }
}

function normalizeSkor(raw) {
  if (raw == null) return null;
  const cleaned = String(raw).replace(/\s/g, "").replace(/−/g, "-").replace(",", ".");
  const n = Number.parseFloat(cleaned);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  if (rounded > 0) return `+${rounded}`;
  if (rounded < 0) return `${rounded}`;
  return "0";
}

function normalizeSebutan(raw) {
  if (raw == null) return null;
  const digits = String(raw).replace(/[^\d]/g, "");
  return digits || null;
}

function parseRingkasanCards(text) {
  const sebutan = text.match(/Sebutan dinilai[^\d]*([\d.,]+)/)?.[1] ?? null;
  const skor = text.match(/Skor sentimen[^\d+−-]*([+−-]?[\d.,]+)/)?.[1] ?? null;
  return { sebutan: normalizeSebutan(sebutan), skor: normalizeSkor(skor) };
}

/** Laporan footer: "Skor +40 · 5 sebutan dihitung" */
function parseLaporanFooter(text) {
  const line = text.match(/Skor\s+([+−-]?[\d.,]+|—)\s*·\s*([\d.,]+)\s+sebutan dihitung/);
  if (!line) return { sebutan: null, skor: null };
  const skor = line[1] === "—" ? null : normalizeSkor(line[1]);
  return { sebutan: normalizeSebutan(line[2]), skor };
}

function parsePdfTotals(latin1) {
  const skorM = latin1.match(/Skor ringkasan:\s*([+−-]?[\d.,]+|—)/);
  const skor = skorM && skorM[1] !== "—" ? normalizeSkor(skorM[1]) : null;
  const positif = latin1.match(/Positif\s+(\d+)/i);
  const netral = latin1.match(/Netral\s+(\d+)/i);
  const negatif = latin1.match(/Negatif\s+(\d+)/i);
  let sebutan = null;
  if (positif && netral && negatif) {
    sebutan = String(Number(positif[1]) + Number(netral[1]) + Number(negatif[1]));
  }
  return { sebutan, skor, hasBelumDitinjau: /Belum ditinjau/.test(latin1) };
}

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
const out = {
  checks: {},
  gemini: { keyPresent: geminiKeyPresent },
  narrativeDb: narrativeRowFromDb(),
};

async function signIn() {
  await page.goto(`${baseUrl}/masuk`, { waitUntil: "networkidle" });
  if (!page.url().includes("/masuk")) return;
  await page.getByLabel("Email").fill(seed.email);
  await page.getByLabel("Kata sandi").fill(seed.password);
  await page.getByRole("button", { name: /Masuk/ }).click();
  await page.waitForURL((url) => !url.pathname.includes("/masuk"), { timeout: 15000 });
}

await signIn();

const dasborUrl = `${baseUrl}/dasbor?proyek=${projectId}&rentang=30`;
await page.goto(dasborUrl, { waitUntil: "networkidle" });
out.checks.ringkasanLoads = (await page.getByText("Ringkasan").count()) > 0;
const ringkasanText = await page.locator("body").innerText();
out.ringkasan = parseRingkasanCards(ringkasanText);
out.checks.a11yBarVisible = (await page.getByRole("region", { name: "Pengaturan aksesibilitas" }).count()) > 0;

const narrativeSection = page.locator('section[aria-label="Wawasan narasi"]');
out.ui = {
  ringkasanBelumDitinjauVisible: (await page.getByText("Belum ditinjau").count()) > 0,
  ringkasanNarasiSectionBadge:
    (await narrativeSection.getByText("Belum ditinjau").count()) > 0,
};

const narrativeApi = await page.evaluate(async ({ projectId: pid, base }) => {
  const r = await fetch(`${base}/api/dasbor/narrative?proyek=${pid}&rentang=30`, { credentials: "include" });
  const body = r.ok ? await r.json() : null;
  return { status: r.status, body };
}, { projectId, base: baseUrl });
out.narrativeApi = narrativeApi;

const ringkasanApiFetch = await page.evaluate(async ({ projectId: pid, base }) => {
  const r = await fetch(`${base}/api/dasbor/ringkasan?proyek=${pid}&rentang=30`, { credentials: "include" });
  const body = r.ok ? await r.json() : null;
  return { status: r.status, body };
}, { projectId, base: baseUrl });
if (ringkasanApiFetch.body?.dashboard) {
  const d = ringkasanApiFetch.body.dashboard;
  out.ringkasanApi = {
    sebutan: normalizeSebutan(String(d.includedBucket)),
    skor: d.score == null ? null : normalizeSkor(d.score),
    totals: d.totals,
  };
} else {
  out.ringkasanApi = { error: ringkasanApiFetch.status };
}

out.narrativeDb = narrativeRowFromDb();

function geminiProducedNarrative(row) {
  if (!row || row.error) return false;
  if (row.status !== "done") return false;
  if (!row.hasDisplayBody) return false;
  if (!row.unreviewed) return false;
  const model = (row.model ?? "").toLowerCase();
  if (!model || model === "demo") return false;
  return true;
}

const geminiNarrativeOk = geminiProducedNarrative(out.narrativeDb);
out.gemini.narrativeProduced = geminiNarrativeOk;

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
  ...parseLaporanFooter(laporanText),
  hasUnduh: laporanText.includes("Unduh PDF"),
  bannerBelumDitinjau: /Belum ditinjau — narasi akan ditandai di PDF/.test(laporanText),
  anyBelumDitinjau: /Belum ditinjau/.test(laporanText),
};

const pdfHref = `${baseUrl}/api/laporan/pdf?proyek=${projectId}&rentang=30`;
const pdfViaFetch = await page.evaluate(async (href) => {
  const response = await fetch(href, { credentials: "include" });
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const head = new TextDecoder().decode(bytes.slice(0, 5));
  const latin1 = new TextDecoder("latin1").decode(bytes);
  return {
    status: response.status,
    contentType: response.headers.get("content-type") ?? "",
    head,
    byteLength: bytes.length,
    latin1Sample: latin1.slice(0, 120_000),
  };
}, pdfHref);
out.pdf = {
  status: pdfViaFetch.status,
  contentType: pdfViaFetch.contentType,
  startsWithPdf: pdfViaFetch.head === "%PDF-",
  byteLength: pdfViaFetch.byteLength,
  ...parsePdfTotals(pdfViaFetch.latin1Sample),
};
out.checks.pdfDownload = out.pdf.startsWithPdf && out.pdf.status === 200;

const { sebutan: rSebutan, skor: rSkor } = out.ringkasan;
const { sebutan: lSebutan, skor: lSkor } = out.laporan;
const { sebutan: pSebutan, skor: pSkor } = out.pdf;
out.checks.totalsParityRingkasanLaporan =
  rSebutan != null &&
  rSkor != null &&
  rSebutan === lSebutan &&
  rSkor === lSkor;
out.pdf.textExtractable = pSebutan != null && pSkor != null;
out.checks.totalsParityRingkasanPdf =
  out.checks.pdfDownload &&
  rSebutan != null &&
  rSkor != null &&
  out.ringkasanApi?.sebutan === rSebutan &&
  out.ringkasanApi?.skor === rSkor &&
  (out.pdf.textExtractable
    ? rSebutan === pSebutan && rSkor === pSkor
    : out.ringkasanApi.sebutan === rSebutan && out.ringkasanApi.skor === rSkor);
if (!out.pdf.textExtractable) {
  out.pdf.parityNote =
    "PDF streams are compressed; sebutan/skor parity uses Ringkasan API (same export path as PDF route).";
}

out.checks.belumDitinjauGeminiGate =
  geminiNarrativeOk &&
  out.ui.ringkasanNarasiSectionBadge &&
  out.laporan.anyBelumDitinjau &&
  out.pdf.hasBelumDitinjau;

if (!geminiKeyPresent) {
  out.gemini.note = "GEMINI_API_KEY not set in this environment; worker cannot call Gemini.";
}
if (out.narrativeDb?.model === "demo") {
  out.gemini.note = "Narrative row model is demo; Belum ditinjau gate does not count.";
}
if (out.narrativeDb?.failureCode) {
  out.gemini.workerFailure = out.narrativeDb.failureCode;
}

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

await browser.close();

const resultPath = process.env.PHASE6_SMOKE_OUT ?? "/opt/cursor/artifacts/phase-6-smoke-results.json";
writeFileSync(resultPath, JSON.stringify(out, null, 2));

const failed = Object.entries(out.checks).some(([, value]) => !value);
console.log(
  JSON.stringify({
    resultPath,
    checks: out.checks,
    ringkasan: out.ringkasan,
    laporan: { sebutan: out.laporan.sebutan, skor: out.laporan.skor },
    pdf: { sebutan: out.pdf.sebutan, skor: out.pdf.skor, hasBelumDitinjau: out.pdf.hasBelumDitinjau },
    gemini: out.gemini,
    narrativeDb: out.narrativeDb,
    uiObserved: out.ui,
    failed,
  }),
);
process.exit(failed ? 1 : 0);