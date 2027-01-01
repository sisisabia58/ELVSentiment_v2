// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CrisisRulesForm } from "./crisis-rules-form";

const saveTopicCrisisRulesAction = vi.fn(async () => ({ ok: true as const }));
const saveTopicCrisisManualStatusAction = vi.fn(async () => ({ ok: true as const }));

vi.mock("@/app/proyek/actions", () => ({
  saveTopicCrisisRulesAction: (...args: unknown[]) => saveTopicCrisisRulesAction(...args),
  saveTopicCrisisManualStatusAction: (...args: unknown[]) => saveTopicCrisisManualStatusAction(...args),
}));

afterEach(() => {
  cleanup();
  saveTopicCrisisRulesAction.mockClear();
  saveTopicCrisisManualStatusAction.mockClear();
});

const initial = [
  {
    topicId: "harga",
    waspadaRule: { type: "negative_count" as const, threshold: 3, window_days: 7 },
    crisisRule: { type: "negative_count" as const, threshold: 5, window_days: 7 },
    manualStatus: null,
  },
];

describe("CrisisRulesForm", () => {
  it("renders Simpan aturan and Hapus override for each topic", () => {
    render(<CrisisRulesForm projectId="p1" topics={[{ id: "harga", label: "Harga" }]} initial={initial} />);
    expect(screen.getByRole("button", { name: "Simpan aturan" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hapus override" })).toBeTruthy();
  });

  it("calls save actions when Simpan aturan is clicked", async () => {
    render(<CrisisRulesForm projectId="p1" topics={[{ id: "harga", label: "Harga" }]} initial={initial} />);
    fireEvent.click(screen.getByRole("button", { name: "Simpan aturan" }));
    await waitFor(() => expect(saveTopicCrisisRulesAction).toHaveBeenCalledTimes(1));
    expect(saveTopicCrisisRulesAction).toHaveBeenCalledWith({
      projectId: "p1",
      topicId: "harga",
      waspada: { type: "negative_count", threshold: 3, window_days: 7 },
      crisis: { type: "negative_count", threshold: 5, window_days: 7 },
    });
    await waitFor(() => expect(saveTopicCrisisManualStatusAction).toHaveBeenCalledWith({
      projectId: "p1",
      topicId: "harga",
      manualStatus: null,
    }));
  });

  it("calls manual clear when Hapus override is clicked", async () => {
    render(<CrisisRulesForm projectId="p1" topics={[{ id: "harga", label: "Harga" }]} initial={initial} />);
    fireEvent.click(screen.getByRole("button", { name: "Hapus override" }));
    await waitFor(() =>
      expect(saveTopicCrisisManualStatusAction).toHaveBeenCalledWith({
        projectId: "p1",
        topicId: "harga",
        manualStatus: null,
      }),
    );
  });

  it("persists mention_count when jenis hitungan is changed", async () => {
    render(<CrisisRulesForm projectId="p1" topics={[{ id: "harga", label: "Harga" }]} initial={initial} />);
    fireEvent.change(screen.getByLabelText("Jenis hitungan"), { target: { value: "mention_count" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan aturan" }));
    await waitFor(() => expect(saveTopicCrisisRulesAction).toHaveBeenCalledTimes(1));
    expect(saveTopicCrisisRulesAction).toHaveBeenCalledWith({
      projectId: "p1",
      topicId: "harga",
      waspada: { type: "mention_count", threshold: 3, window_days: 7 },
      crisis: { type: "mention_count", threshold: 5, window_days: 7 },
    });
  });
});