import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCrisisRule, type CrisisRule } from "../domain/crisis-status";

type CrisisDefaultsFile = {
  approved?: boolean;
  waspada?: unknown;
  crisis?: unknown;
};

function readJson<T>(name: string): T {
  const configDir = process.env.CONFIG_DIR?.trim();
  const file = configDir
    ? path.join(configDir, name)
    : path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../../config", name);
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

export function readCrisisDefaults(): { approved: boolean; waspada: CrisisRule | null; crisis: CrisisRule | null } {
  const file = readJson<CrisisDefaultsFile>("crisis-defaults.json");
  return {
    approved: file.approved === true,
    waspada: parseCrisisRule(file.waspada),
    crisis: parseCrisisRule(file.crisis),
  };
}

export function defaultTopicRules(): { waspada: CrisisRule; crisis: CrisisRule } | null {
  const defaults = readCrisisDefaults();
  if (!defaults.approved || !defaults.waspada || !defaults.crisis) return null;
  return { waspada: defaults.waspada, crisis: defaults.crisis };
}