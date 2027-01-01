import type { Sentiment, TriageJudgment } from "./present";

export const NEGATIVE_TRIGGER_PHRASES_LABEL = "Frasa pemicu";

const MAX_PHRASES = 8;

function normalizePhrase(phrase: string): string | null {
  const trimmed = phrase.replace(/\s+/g, " ").trim();
  if (trimmed.length < 2 || trimmed.length > 120 || !/\p{L}|\p{N}/u.test(trimmed)) return null;
  return trimmed;
}

export function normalizeStoredTriggerPhrases(raw: string[]): string[] {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const item of raw) {
    const phrase = normalizePhrase(item);
    if (!phrase) continue;
    const key = phrase.toLocaleLowerCase("id");
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(phrase);
    if (kept.length >= MAX_PHRASES) break;
  }
  return kept;
}

export function resolveNegativeTriggerPhrases(input: {
  sentiment: Sentiment | null;
  stored: string[];
  triageVerifiedExcerpt?: string | null;
}): string[] {
  if (input.sentiment !== "negative") return [];
  const stored = normalizeStoredTriggerPhrases(input.stored);
  if (stored.length > 0) return stored;
  if (input.triageVerifiedExcerpt) {
    const fromExcerpt = normalizeStoredTriggerPhrases([input.triageVerifiedExcerpt]);
    if (fromExcerpt.length > 0) return fromExcerpt;
  }
  return [];
}

export function triageExcerptOf(judgment: TriageJudgment | null | undefined): string | null {
  return judgment?.verifiedExcerpt ?? null;
}

export function parseAdaFrasaPemicuFilter(value: string | undefined): boolean {
  return value === "1" || value === "true";
}

export function parseFrasaDrilldownFilter(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Stored phrases only — used for Sebutan list filters (no triage excerpt fallback). */
export function storedTriggerPhrasesForListFilter(input: {
  sentiment: Sentiment | null;
  storedNegativeTriggerPhrases: readonly string[];
}): string[] {
  return resolveNegativeTriggerPhrases({
    sentiment: input.sentiment,
    stored: [...(input.storedNegativeTriggerPhrases ?? [])],
    triageVerifiedExcerpt: null,
  });
}

export function mentionMatchesAdaFrasaPemicuFilter(mention: {
  bucket: string;
  sentiment: Sentiment | null;
  storedNegativeTriggerPhrases: readonly string[];
}): boolean {
  if (mention.bucket !== "included") return false;
  return storedTriggerPhrasesForListFilter(mention).length > 0;
}

export function mentionMatchesFrasaDrilldown(
  mention: { sentiment: Sentiment | null; storedNegativeTriggerPhrases: readonly string[] },
  frasa: string,
): boolean {
  const key = frasa.toLocaleLowerCase("id");
  return storedTriggerPhrasesForListFilter(mention).some((phrase) => phrase.toLocaleLowerCase("id") === key);
}