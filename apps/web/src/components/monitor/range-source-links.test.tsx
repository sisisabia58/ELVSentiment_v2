// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RangeSourceLinks } from "./range-source-links";

afterEach(() => cleanup());

describe("RangeSourceLinks", () => {
  it("targets laporan path and preserves sumber when changing rentang", () => {
    render(
      <RangeSourceLinks projectId="p1" range="30" source="threads" basePath="/laporan" />,
    );
    const thirty = screen.getByRole("link", { name: "30 hari" });
    expect(thirty.getAttribute("aria-current")).toBe("true");
    expect(thirty.getAttribute("href")).toContain("/laporan");
    expect(thirty.getAttribute("href")).toContain("rentang=30");
    expect(thirty.getAttribute("href")).toContain("sumber=threads");
    const seven = screen.getByRole("link", { name: "7 hari" });
    expect(seven.getAttribute("href")).toContain("rentang=7");
    expect(seven.getAttribute("href")).toContain("sumber=threads");
  });

  it("omits Google News chip when showGoogleNewsSourceFilter is false", () => {
    render(<RangeSourceLinks projectId="p1" range="7" source="" basePath="/laporan" showGoogleNewsSourceFilter={false} />);
    expect(screen.queryByRole("link", { name: "Google News" })).toBeNull();
  });

  it("shows Google News chip when showGoogleNewsSourceFilter is true", () => {
    render(<RangeSourceLinks projectId="p1" range="7" source="" basePath="/laporan" showGoogleNewsSourceFilter />);
    expect(screen.getByRole("link", { name: "Google News" })).toBeTruthy();
  });

  it("targets pengumpulan path and preserves sumber when changing rentang", () => {
    render(
      <RangeSourceLinks projectId="p1" range="30" source="instagram" basePath="/pengumpulan" showGoogleNewsSourceFilter={false} />,
    );
    const thirty = screen.getByRole("link", { name: "30 hari" });
    expect(thirty.getAttribute("aria-current")).toBe("true");
    expect(thirty.getAttribute("href")).toContain("/pengumpulan");
    expect(thirty.getAttribute("href")).toContain("rentang=30");
    expect(thirty.getAttribute("href")).toContain("sumber=instagram");
    const instagram = screen.getByRole("link", { name: "Instagram" });
    expect(instagram.getAttribute("aria-current")).toBe("true");
    const seven = screen.getByRole("link", { name: "7 hari" });
    expect(seven.getAttribute("href")).toContain("rentang=7");
    expect(seven.getAttribute("href")).toContain("sumber=instagram");
    expect(seven.getAttribute("href")).not.toContain("kata_kunci");
    expect(screen.queryByRole("link", { name: "Google News" })).toBeNull();
  });

  it("preserves kata_kunci on banding when changing rentang", () => {
    render(
      <RangeSourceLinks projectId="p1" range="30" source="" basePath="/banding" kataKunci="kopi" />,
    );
    expect(screen.getByRole("link", { name: "7 hari" }).getAttribute("href")).toContain("kata_kunci=kopi");
    expect(screen.getByRole("link", { name: "7 hari" }).getAttribute("href")).toContain("rentang=7");
  });
});