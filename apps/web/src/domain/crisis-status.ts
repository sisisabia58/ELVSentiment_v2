export type CrisisLevel = "crisis" | "waspada" | "normal";

export type CrisisRuleType = "negative_count" | "mention_count";

export type CrisisRule = {
  type: CrisisRuleType;
  threshold: number;
  window_days: number;
};

const RULE_TYPES: readonly CrisisRuleType[] = ["negative_count", "mention_count"];

export function parseCrisisLevel(raw: unknown): CrisisLevel | null {
  if (raw === "crisis" || raw === "waspada" || raw === "normal") return raw;
  return null;
}

export function parseCrisisRule(raw: unknown): CrisisRule | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const type = row.type;
  if (typeof type !== "string" || !RULE_TYPES.includes(type as CrisisRuleType)) return null;
  const threshold = row.threshold;
  const windowDays = row.window_days;
  if (typeof threshold !== "number" || !Number.isFinite(threshold) || threshold < 1) return null;
  if (typeof windowDays !== "number" || !Number.isFinite(windowDays) || windowDays < 1 || windowDays > 30) {
    return null;
  }
  return { type: type as CrisisRuleType, threshold: Math.floor(threshold), window_days: Math.floor(windowDays) };
}

export function crisisLevelLabel(level: CrisisLevel): string {
  switch (level) {
    case "crisis":
      return "Krisis";
    case "waspada":
      return "Waspada";
    case "normal":
      return "Normal";
  }
}

export function crisisRuleTypeLabel(type: CrisisRuleType): string {
  return type === "negative_count" ? "Sebutan negatif" : "Semua sebutan termasuk";
}

export function crisisRuleSummary(rule: CrisisRule): string {
  const window = rule.window_days;
  const threshold = rule.threshold;
  if (rule.type === "negative_count") {
    return `≥${threshold} sebutan negatif dalam ${window} hari`;
  }
  return `≥${threshold} sebutan dalam ${window} hari`;
}