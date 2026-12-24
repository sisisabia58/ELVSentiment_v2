"use client";

import { lensUiEnabled } from "@/monitor/lens-ui";
import { LensAccessibilityBar } from "./accessibility-bar";
import { WorkspaceShell } from "./shell";

type ShellProps = React.ComponentProps<typeof WorkspaceShell>;

export function LensWorkspaceShell(props: ShellProps) {
  const bar = lensUiEnabled() ? <LensAccessibilityBar /> : props.accessibilityBar;
  return <WorkspaceShell {...props} accessibilityBar={bar} />;
}