export type TextMatch = "literal_match" | "no_literal_match" | "unknown_text" | "legacy_unassessed";

import { dedupeStoryMentions } from "./story-dedupe";
import type { PresentedMention } from "./present";

export type TextMatchCounts = { candidates: number; literal: number; unknown: number };

export const TEXT_MATCH_LABEL: Record<TextMatch, string> = {
  literal_match: "Cocok teks",
  no_literal_match: "Tidak cocok teks",
  unknown_text: "Belum pasti",
  legacy_unassessed: "Cocok teks belum dinilai",
};

export function textMatchOf(statuses: readonly string[]): TextMatch {
  if (statuses.includes("literal_match")) return "literal_match";
  if (statuses.length === 0) return "legacy_unassessed";
  if (statuses.includes("unknown_text")) return "unknown_text";
  return "no_literal_match";
}

export type TextMatchCorrection = { relevance: "relevant" | "irrelevant" } | null | undefined;

/** Owner tinjau overrides association-derived text match; associations alone do not change after review. */
export function textMatchWithCorrection(
  associationStatuses: readonly string[],
  correction: TextMatchCorrection,
): TextMatch {
  if (correction) {
    return correction.relevance === "relevant" ? "literal_match" : "no_literal_match";
  }
  return textMatchOf(associationStatuses);
}

export function textMatchCounts(mentions: readonly { textMatch: TextMatch }[]): TextMatchCounts {
  let literal = 0;
  let unknown = 0;
  for (const mention of mentions) {
    if (mention.textMatch === "literal_match") literal += 1;
    else if (mention.textMatch === "unknown_text" || mention.textMatch === "legacy_unassessed") unknown += 1;
  }
  return { candidates: mentions.length, literal, unknown };
}

/** Relevansi teks line on Ringkasan/Sebutan — one logical story per cross-outlet cluster (same as includedBucket dedupe). */
export function textMatchCountsDeduped(mentions: readonly PresentedMention[]): TextMatchCounts {
  return textMatchCounts(dedupeStoryMentions(mentions));
}

export type TextMatchFilter = "" | "cocok" | "belum_pasti" | "tidak_cocok";

export function parseTextMatchFilter(value: string | undefined): TextMatchFilter {
  if (value === "cocok" || value === "belum_pasti" || value === "tidak_cocok") return value;
  return "";
}

export function mentionMatchesTextMatchFilter(mention: { textMatch: TextMatch }, filter: TextMatchFilter): boolean {
  if (!filter) return true;
  if (filter === "cocok") return mention.textMatch === "literal_match";
  if (filter === "tidak_cocok") return mention.textMatch === "no_literal_match";
  return mention.textMatch === "unknown_text" || mention.textMatch === "legacy_unassessed";
}
