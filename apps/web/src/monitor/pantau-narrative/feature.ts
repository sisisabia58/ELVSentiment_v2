import type { Env } from "../search/feature";

function flag(value: string | undefined): boolean {
  const normalized = value?.trim().toLocaleLowerCase("en-US");
  return normalized === "1" || normalized === "true";
}

export function pantauNarrativeEnabled(env: Env = process.env): boolean {
  return flag(env.PANTAU_NARRATIVE_ENABLED);
}

export function pantauNarrativeAiProvider(env: Env = process.env): string {
  return env.PANTAU_NARRATIVE_AI_PROVIDER?.trim() || "demo";
}

export function pantauNarrativeUiEnabled(env: Env = process.env): boolean {
  return pantauNarrativeEnabled(env);
}