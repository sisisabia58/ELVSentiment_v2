"use client";

import { useEffect, useState } from "react";
import { PantauNarrativePanel } from "./pantau-narrative-panel";

export function DashboardNarrativeSlot(props: {
  projectId: string;
  range: string;
  source: string;
  enabled: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !props.enabled) return null;
  return <PantauNarrativePanel {...props} />;
}