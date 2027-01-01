import type { CrisisLevel } from "../domain/crisis-status";
import type { TopicCrisisView } from "./crisis-load";

export type StatusIsuListFilter = Extract<CrisisLevel, "waspada" | "crisis">;

export function parseStatusIsuFilter(value: string | undefined): StatusIsuListFilter | null {
  if (!value || value === "semua") return null;
  if (value === "waspada" || value === "crisis") return value;
  return null;
}

export function topicIdsAtStatusIsuLevel(
  views: readonly TopicCrisisView[],
  level: StatusIsuListFilter,
): ReadonlySet<string> {
  return new Set(views.filter((view) => view.level === level).map((view) => view.topicId));
}

export function mentionMatchesStatusIsuFilter(
  mention: { bucket: string; topics: readonly string[] },
  topicIdsAtLevel: ReadonlySet<string>,
): boolean {
  if (mention.bucket !== "included") return false;
  if (topicIdsAtLevel.size === 0) return false;
  return mention.topics.some((topicId) => topicIdsAtLevel.has(topicId));
}

export const STATUS_ISU_FILTER_LABEL: Record<StatusIsuListFilter, string> = {
  waspada: "Waspada",
  crisis: "Krisis",
};