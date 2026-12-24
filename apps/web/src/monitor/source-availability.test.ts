// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SourceChoices } from "../components/monitor/source-choices";
import { sourceCredentials } from "./policy";
import { sourceStatusLines } from "./source-status";

afterEach(cleanup);

describe("source availability without an X token", () => {
  it("uses the ScrapeAtlas key for X and the other scheduled sources", () => {
    expect(sourceCredentials({ THREADS_ACCESS_TOKEN: "test-threads-token" })).toEqual({
      x: false,
      threads: false,
      instagram: false,
      tiktok: false,
      youtube: false,
      google_news: false,
    });
    expect(
      sourceCredentials({
        SCRAPEATLAS_API_KEY: "sa-key",
      }),
    ).toEqual({
      x: true,
      threads: true,
      instagram: true,
      tiktok: true,
      youtube: true,
      google_news: false,
    });
    expect(
      sourceCredentials({
        SCRAPEATLAS_API_KEY: "sa-key",
        SERPER_API_KEY: "serper-key",
      }),
    ).toEqual({
      x: true,
      threads: true,
      instagram: true,
      tiktok: true,
      youtube: true,
      google_news: true,
    });
    expect(sourceCredentials({ SERPER_API_KEY: "serper-key" })).toEqual({
      x: false,
      threads: false,
      instagram: false,
      tiktok: false,
      youtube: false,
      google_news: true,
    });
    expect(sourceCredentials({ X_BEARER_TOKEN: "x-token" })).toEqual({
      x: false,
      threads: false,
      instagram: false,
      tiktok: false,
      youtube: false,
      google_news: false,
    });
    expect(
      sourceStatusLines([{ source: "x", state: "unavailable", configured: false }]),
    ).toEqual(["Status X: Tidak tersedia"]);
  });

  it("does not read x-budget.json from sourceCredentials", () => {
    const source = readFileSync(path.resolve(__dirname, "./policy.ts"), "utf8");
    const start = source.indexOf("export function sourceCredentials");
    const nextExport = source.indexOf("\nexport ", start + 1);
    const body = nextExport === -1 ? source.slice(start) : source.slice(start, nextExport);
    expect(body).not.toContain("x-budget.json");
  });

  it("renders checkboxes for scheduled sources with unavailable hints when unconfigured", () => {
    render(
      createElement(SourceChoices, {
        credentials: { x: true, threads: true, instagram: false, tiktok: false },
        selected: ["x", "threads"],
        onChange: () => undefined,
      }),
    );
    expect(screen.getByRole("checkbox", { name: /^X/ })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /^Threads/ })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /^Instagram/ })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /^TikTok/ })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /^YouTube/ })).toBeTruthy();
    expect(
      screen.getByText("Google News memerlukan konfigurasi Serper untuk pengumpulan terjadwal."),
    ).toBeTruthy();
    expect(
      screen.getByText("Sumber Instagram sedang tidak tersedia, kami sedang memperbaikinya."),
    ).toBeTruthy();
    expect(
      screen.getByText("Sumber TikTok sedang tidak tersedia, kami sedang memperbaikinya."),
    ).toBeTruthy();
  });
});


describe("configured source copy", () => {
  it("does not call a configured source unavailable in settings or onboarding copy", () => {
    render(
      createElement(SourceChoices, {
        credentials: { x: true, threads: true, instagram: true, tiktok: true, youtube: true },
        selected: ["x", "threads"],
        onChange: () => undefined,
      }),
    );
    expect(screen.queryByText(/Sumber .* sedang tidak tersedia/)).toBeNull();
    expect(
      screen.getByText("Google News memerlukan konfigurasi Serper untuk pengumpulan terjadwal."),
    ).toBeTruthy();
  });
});
