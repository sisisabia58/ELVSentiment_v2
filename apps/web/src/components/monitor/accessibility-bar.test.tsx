// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LensAccessibilityBar } from "./accessibility-bar";

const STORAGE_KEY = "elv-a11y-prefs";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.classList.remove("a11y-text-large", "a11y-high-contrast");
});

describe("LensAccessibilityBar", () => {
  it("persists text size toggle", () => {
    render(<LensAccessibilityBar />);
    fireEvent.click(screen.getByRole("button", { name: "Besar" }));
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.textSize).toBe("large");
    expect(document.documentElement.classList.contains("a11y-text-large")).toBe(true);
    const { unmount } = render(<LensAccessibilityBar />);
    unmount();
    render(<LensAccessibilityBar />);
    expect(document.documentElement.classList.contains("a11y-text-large")).toBe(true);
  });

  it("toggles high contrast class on html", () => {
    render(<LensAccessibilityBar />);
    fireEvent.click(screen.getByRole("button", { name: "Kontras tinggi" }));
    expect(document.documentElement.classList.contains("a11y-high-contrast")).toBe(true);
  });
});