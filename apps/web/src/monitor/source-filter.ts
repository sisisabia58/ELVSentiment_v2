import type { SourceKey } from "./dashboard";
import type { SourceId } from "./sources";
import { PANTAU_SOURCE_FILTER_SOURCES } from "./sources";

const FILTERABLE = new Set<string>(PANTAU_SOURCE_FILTER_SOURCES);

/** URL `sumber` values for Dasbor / Sebutan (all Pantau scheduled sources). */
export function parsePantauSourceFilter(value: string | undefined | null): SourceKey {
  if (!value) return "all";
  if (FILTERABLE.has(value)) return value as SourceId;
  return "all";
}

export function mentionMatchesPantauSourceFilter(
  mentionSource: SourceId,
  filterValue: string | undefined | null,
): boolean {
  if (!filterValue) return true;
  const parsed = parsePantauSourceFilter(filterValue);
  return parsed === "all" ? true : mentionSource === parsed;
}