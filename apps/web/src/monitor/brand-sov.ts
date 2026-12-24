import { isCompetitorOnly, parseKeywordRole, type KeywordRole } from "../domain/keyword-role";

export type MentionRoleInput = {
  keywordRolesMatched?: readonly KeywordRole[];
  matchedVariants?: readonly string[];
};

export function keywordRolesForMention(
  mention: MentionRoleInput,
  variantRoles: Readonly<Record<string, KeywordRole>>,
): KeywordRole[] {
  if (mention.keywordRolesMatched && mention.keywordRolesMatched.length > 0) {
    return [...mention.keywordRolesMatched];
  }
  return (mention.matchedVariants ?? []).map((text) => parseKeywordRole(variantRoles[text]));
}

export function brandShareDenominator(
  mentions: readonly MentionRoleInput[],
  variantRoles: Readonly<Record<string, KeywordRole>>,
): number {
  let count = 0;
  for (const mention of mentions) {
    const roles = keywordRolesForMention(mention, variantRoles);
    if (roles.length === 0 || !isCompetitorOnly(roles)) count += 1;
  }
  return count;
}