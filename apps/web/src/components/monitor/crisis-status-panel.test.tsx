// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CrisisStatusPanel } from "./crisis-status-panel";

afterEach(() => cleanup());

describe("CrisisStatusPanel", () => {
  it("renders Waspada status and evidence link", () => {
    render(
      <CrisisStatusPanel
        projectId="p1"
        topicsEmpty={false}
        topicsEmptyCopy=""
        range="7"
        rows={[
          {
            topicId: "harga",
            topicLabel: "Harga",
            level: "waspada",
            waspadaRule: { type: "negative_count", threshold: 3, window_days: 7 },
            crisisRule: { type: "negative_count", threshold: 5, window_days: 7 },
            manualStatus: null,
            ruleFired: "waspada",
            evidenceIds: ["m1", "m2", "m3"],
            ruleSummary: "≥3 sebutan negatif dalam 7 hari",
          },
        ]}
      />,
    );
    expect(screen.getByText("Waspada")).toBeTruthy();
    const href = screen.getByRole("link", { name: /Lihat bukti/i }).getAttribute("href") ?? "";
    expect(href).toContain("topik=Harga");
    expect(href).toContain("bukti_krisis=1");
    expect(href).toContain("sentimen=negative");
    expect(href).toContain("status_isu=waspada");
  });

  it("omits negative sentiment filter when rules use mention_count", () => {
    render(
      <CrisisStatusPanel
        projectId="p1"
        topicsEmpty={false}
        topicsEmptyCopy=""
        range="7"
        rows={[
          {
            topicId: "harga",
            topicLabel: "Harga",
            level: "waspada",
            waspadaRule: { type: "mention_count", threshold: 3, window_days: 7 },
            crisisRule: { type: "mention_count", threshold: 5, window_days: 7 },
            manualStatus: null,
            ruleFired: "waspada",
            evidenceIds: ["m1", "m2", "m3"],
            ruleSummary: "≥3 sebutan dalam 7 hari",
          },
        ]}
      />,
    );
    const href = screen.getByRole("link", { name: /Lihat bukti/i }).getAttribute("href") ?? "";
    expect(href).toContain("bukti_krisis=1");
    expect(href).not.toContain("sentimen=negative");
    expect(href).toContain("status_isu=waspada");
  });

  it("renders Krisis evidence link with status_isu=crisis", () => {
    render(
      <CrisisStatusPanel
        projectId="p1"
        topicsEmpty={false}
        topicsEmptyCopy=""
        range="30"
        rows={[
          {
            topicId: "layanan",
            topicLabel: "Layanan",
            level: "crisis",
            waspadaRule: { type: "negative_count", threshold: 3, window_days: 7 },
            crisisRule: { type: "negative_count", threshold: 5, window_days: 7 },
            manualStatus: null,
            ruleFired: "crisis",
            evidenceIds: ["m1", "m2", "m3", "m4", "m5"],
            ruleSummary: "≥5 sebutan negatif dalam 7 hari",
          },
        ]}
      />,
    );
    expect(screen.getByText("Krisis")).toBeTruthy();
    const href = screen.getByRole("link", { name: /Lihat bukti/i }).getAttribute("href") ?? "";
    expect(href).toContain("topik=Layanan");
    expect(href).toContain("bukti_krisis=1");
    expect(href).toContain("sentimen=negative");
    expect(href).toContain("status_isu=crisis");
    expect(href).toContain("rentang=30");
  });

  it("includes sumber on evidence links when Ringkasan source filter is active", () => {
    render(
      <CrisisStatusPanel
        projectId="p1"
        topicsEmpty={false}
        topicsEmptyCopy=""
        range="30"
        source="instagram"
        rows={[
          {
            topicId: "harga",
            topicLabel: "Harga",
            level: "waspada",
            waspadaRule: { type: "negative_count", threshold: 3, window_days: 7 },
            crisisRule: { type: "negative_count", threshold: 5, window_days: 7 },
            manualStatus: null,
            ruleFired: "waspada",
            evidenceIds: ["m1"],
            ruleSummary: "≥3 sebutan negatif dalam 7 hari",
          },
        ]}
      />,
    );
    const href = screen.getByRole("link", { name: /Lihat bukti/i }).getAttribute("href") ?? "";
    expect(href).toContain("sumber=instagram");
    expect(href).toContain("topik=Harga");
    expect(href).toContain("bukti_krisis=1");
    expect(href).toContain("status_isu=waspada");
  });
});