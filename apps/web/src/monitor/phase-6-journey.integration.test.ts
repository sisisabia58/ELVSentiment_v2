import { describe, expect, it } from "vitest";
import { PDF_API_PATH, PHASE_6_JOURNEY_PATHS } from "./nav-routes";
import { projectHref } from "./links";

describe("Phase 6 journey links", () => {
  const projectId = "p-journey";

  it("each monitor path preserves proyek query", () => {
    for (const path of PHASE_6_JOURNEY_PATHS) {
      if (path === "/onboarding") continue;
      const href = projectHref(path, projectId, { rentang: "7", sumber: "all" });
      expect(href).toContain(`proyek=${projectId}`);
    }
  });

  it("pdf api path includes filters", () => {
    const href = projectHref(PDF_API_PATH, projectId, { rentang: "7", sumber: "threads" });
    expect(href).toBe(`${PDF_API_PATH}?proyek=${projectId}&rentang=7&sumber=threads`);
  });
});