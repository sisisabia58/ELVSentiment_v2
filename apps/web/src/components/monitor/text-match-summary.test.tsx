// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TextMatchSummary } from "./text-match-summary";

afterEach(cleanup);

function summaryLineText() {
  const line = [...document.querySelectorAll("p.tabular-nums")].find((node) => (node.textContent ?? "").includes("Cocok teks"));
  return line?.textContent ?? "";
}

describe("text match summary", () => {
  it("shows the three proposed counts and the honest caption", () => {
    render(<TextMatchSummary counts={{ candidates: 12, literal: 7, unknown: 3 }} />);
    expect(summaryLineText()).toBe("Kandidat 12 · Cocok teks 7 · Belum pasti 3");
    expect(screen.getByText("Pencocokan teks, bukan verifikasi makna.")).toBeTruthy();
  });

  it("links each count when hrefs are provided", () => {
    render(
      <TextMatchSummary
        counts={{ candidates: 5, literal: 0, unknown: 5 }}
        links={{ candidates: "/sebutan", literal: "/sebutan?cocok_teks=cocok", unknown: "/sebutan?cocok_teks=belum_pasti" }}
      />,
    );
    expect(summaryLineText()).toBe("Kandidat 5 · Cocok teks 0 · Belum pasti 5");
    expect(screen.getByRole("link", { name: "0" }).getAttribute("href")).toContain("cocok_teks=cocok");
    const belumLinks = screen.getAllByRole("link", { name: "5" });
    expect(belumLinks.some((node) => (node.getAttribute("href") ?? "").includes("cocok_teks=belum_pasti"))).toBe(true);
  });
});