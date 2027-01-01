import { BRAND_MONITORING_ROLES, parseKeywordRole, type KeywordRole } from "../domain/keyword-role";

export function brandKeywords(variantRoles: Readonly<Record<string, KeywordRole>>): string[] {
  return Object.entries(variantRoles)
    .filter(([, role]) => BRAND_MONITORING_ROLES.includes(role))
    .map(([text]) => text)
    .sort((left, right) => left.localeCompare(right, "id"));
}

export function resolveComparisonFocusKeyword(
  raw: string | undefined,
  variantRoles: Readonly<Record<string, KeywordRole>>,
): string {
  const keyword = raw?.trim() ?? "";
  if (!keyword || !(keyword in variantRoles)) return "";
  return keyword;
}
import { keywordRolesForMention, type MentionRoleInput } from "./brand-sov";
import type { PresentedMention } from "./present";

export const BRAND_ENTITY_ID = "brand";

export function competitorEntityId(keyword: string): string {
  return `competitor:${keyword}`;
}

export function hasCompetitorKeyword(variantRoles: Readonly<Record<string, KeywordRole>>): boolean {
  return Object.values(variantRoles).some((role) => role === "competitor");
}

export function competitorKeywords(variantRoles: Readonly<Record<string, KeywordRole>>): string[] {
  return Object.entries(variantRoles)
    .filter(([, role]) => role === "competitor")
    .map(([text]) => text)
    .sort((left, right) => left.localeCompare(right, "id"));
}

export function mentionMatchesBrandEntity(
  mention: MentionRoleInput,
  variantRoles: Readonly<Record<string, KeywordRole>>,
): boolean {
  const roles = keywordRolesForMention(mention, variantRoles);
  return roles.some((role) => BRAND_MONITORING_ROLES.includes(role));
}

export function mentionMatchesCompetitorKeyword(
  mention: MentionRoleInput,
  keyword: string,
  variantRoles: Readonly<Record<string, KeywordRole>>,
): boolean {
  if (!(mention.matchedVariants ?? []).includes(keyword)) return false;
  return parseKeywordRole(variantRoles[keyword]) === "competitor";
}

export function attributeMentionToEntities(
  mention: PresentedMention,
  variantRoles: Readonly<Record<string, KeywordRole>>,
  competitors: readonly string[],
): string[] {
  const entities: string[] = [];
  if (mentionMatchesBrandEntity(mention, variantRoles)) entities.push(BRAND_ENTITY_ID);
  for (const keyword of competitors) {
    if (mentionMatchesCompetitorKeyword(mention, keyword, variantRoles)) {
      entities.push(competitorEntityId(keyword));
    }
  }
  return entities;
}

export function mentionMatchesEntityFilter(
  mention: PresentedMention,
  entitas: "merek" | "pesaing",
  variantRoles: Readonly<Record<string, KeywordRole>>,
  competitors: readonly string[],
): boolean {
  if (entitas === "merek") return mentionMatchesBrandEntity(mention, variantRoles);
  return competitors.some((keyword) => mentionMatchesCompetitorKeyword(mention, keyword, variantRoles));
}

export function parseEntitasFilter(value: string | undefined): "merek" | "pesaing" | "" {
  if (value === "merek" || value === "pesaing") return value;
  return "";
}