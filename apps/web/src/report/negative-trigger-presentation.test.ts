import { describe, expect, it } from "vitest";
import { NEGATIVE_TRIGGER_PHRASES_LABEL } from "@/monitor/negative-trigger-phrases";
import {
  NEGATIVE_TRIGGER_EMPTY_COPY,
  negativeTriggerPreviewLines,
  negativeTriggerReportLines,
} from "./negative-trigger-presentation";

describe("negative trigger presentation", () => {
  it("uses shared label and empty copy", () => {
    expect(negativeTriggerPreviewLines([])).toBe(NEGATIVE_TRIGGER_EMPTY_COPY);
    expect(NEGATIVE_TRIGGER_PHRASES_LABEL).toBe("Frasa pemicu");
  });

  it("formats report lines with verbatim phrases", () => {
    const lines = negativeTriggerReportLines([
      {
        mentionId: "m1",
        excerpt: "Keluhan antrean",
        topicLabel: "Harga",
        phrases: ["antreannya panjang"],
      },
    ]);
    expect(lines[0]?.phraseLine).toBe("antreannya panjang");
    expect(lines[0]?.headline).toContain("Harga");
  });

  it("preview joins rows like PDF body", () => {
    const body = negativeTriggerPreviewLines([
      {
        mentionId: "m1",
        excerpt: "Keluhan",
        topicLabel: null,
        phrases: ["antreannya panjang"],
      },
    ]);
    expect(body).toContain("antreannya panjang");
  });
});