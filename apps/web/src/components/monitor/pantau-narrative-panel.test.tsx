// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { markNarrativeReviewedAction, saveNarrativeEditAction } from "@/app/dasbor/narrative-actions";
import { PantauNarrativePanel } from "./pantau-narrative-panel";

vi.mock("@/app/dasbor/narrative-actions", () => ({
  saveNarrativeEditAction: vi.fn(async () => ({ ok: true })),
  markNarrativeReviewedAction: vi.fn(async () => ({ ok: true })),
}));

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PantauNarrativePanel", () => {
  it("does not render when disabled", () => {
    render(<PantauNarrativePanel projectId="p1" range="7" source="" enabled={false} />);
    expect(screen.queryByLabelText("Wawasan narasi")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows belum ditinjau until marked reviewed and keeps edits after remount", async () => {
    const payloads = [
      { status: "done", displayBody: "Narasi awal.", reviewedAt: null },
      { status: "done", displayBody: "Narasi disimpan.", reviewedAt: null },
      { status: "done", displayBody: "Narasi disimpan.", reviewedAt: null },
      { status: "done", displayBody: "Narasi disimpan.", reviewedAt: "2026-11-01T00:00:00.000Z" },
    ];
    fetchMock.mockImplementation(async () => ({
      ok: true,
      json: async () => payloads.shift() ?? payloads[payloads.length - 1],
    }));

    const { unmount } = render(<PantauNarrativePanel projectId="p1" range="7" source="all" enabled />);
    await waitFor(() => expect(screen.getByText("Belum ditinjau")).toBeTruthy());
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Narasi disimpan." } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(saveNarrativeEditAction).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveProperty("value", "Narasi disimpan."));
    unmount();
    render(<PantauNarrativePanel projectId="p1" range="7" source="all" enabled />);
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveProperty("value", "Narasi disimpan."));
    fireEvent.click(screen.getByRole("button", { name: "Tandai sudah ditinjau" }));
    await waitFor(() => expect(markNarrativeReviewedAction).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText("Belum ditinjau")).toBeNull());
  });

  it("shows safe failure copy without stack traces", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: "failed", failureCode: "missing_key", displayBody: null }),
    });
    render(<PantauNarrativePanel projectId="p1" range="7" source="" enabled />);
    await waitFor(() =>
      expect(
        screen.getByText("Narasi belum tersedia. Grafik ringkasan tetap menampilkan data terkumpul."),
      ).toBeTruthy(),
    );
    expect(screen.queryByText(/missing_key/)).toBeNull();
  });
});