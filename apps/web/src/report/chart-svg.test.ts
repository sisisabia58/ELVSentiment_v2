import { describe, expect, it } from "vitest";
import { comparisonBarsSvg, sentimentStackSvg, trendLineSvg } from "./chart-svg";
import goldenTrend from "./fixtures/trend-points.json";

describe("chart-svg", () => {
  it("renders deterministic trend svg for golden fixture", () => {
    const svg = trendLineSvg(goldenTrend, { width: 400, height: 120 });
    expect(svg).toMatchSnapshot();
  });

  it("renders empty state copy", () => {
    const svg = trendLineSvg([], { width: 200, height: 80 });
    expect(svg).toContain("Tidak ada data");
  });

  it("renders sentiment stack", () => {
    const svg = sentimentStackSvg({ positif: 2, netral: 1, negatif: 1, total: 4 }, { width: 300, height: 60 });
    expect(svg).toContain("<rect");
  });

  it("renders comparison bars", () => {
    const svg = comparisonBarsSvg(
      [
        { label: "Merek", percent: 60 },
        { label: "Pesaing", percent: 40 },
      ],
      { width: 320, height: 96 },
    );
    expect(svg).toContain("60%");
  });
});