// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LensWorkspaceShell } from "./lens-shell";

vi.mock("@/monitor/lens-ui", () => ({
  lensUiEnabled: () => true,
}));

afterEach(() => cleanup());

const baseProps = {
  active: "/dasbor",
  projectId: "p1",
  projectName: "QA",
  projects: [{ id: "p1", name: "QA", initials: "Q" }],
  accountName: "Owner",
  accountEmail: "o@example.com",
  initials: "O",
  attention: 0,
  uncertain: 0,
};

describe("LensWorkspaceShell", () => {
  it("renders accessibility bar once", () => {
    render(
      <LensWorkspaceShell {...baseProps}>
        <p>Konten</p>
      </LensWorkspaceShell>,
    );
    expect(screen.getByRole("region", { name: "Pengaturan aksesibilitas" })).toBeTruthy();
    expect(screen.getAllByRole("region", { name: "Pengaturan aksesibilitas" })).toHaveLength(1);
  });
});