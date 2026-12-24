// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LensSwitchField } from "./lens-switch-field";

vi.mock("@/app/proyek/actions", () => ({
  setProjectLensAction: vi.fn(async () => ({ ok: true })),
}));

afterEach(() => {
  cleanup();
});

describe("LensSwitchField", () => {
  it("shows both lens labels and preservation copy", () => {
    render(<LensSwitchField projectId="p1" lens="customer_voice" />);
    expect(screen.getByText("Suara Pelanggan")).toBeTruthy();
    expect(screen.getByText("Merek & Media")).toBeTruthy();
    expect(screen.getByText(/Data sebutan dan koreksi tidak dihapus/)).toBeTruthy();
  });
});