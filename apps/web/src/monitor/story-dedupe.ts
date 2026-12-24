import type { SourceId } from "./sources";
import { STORY_CLUSTER_SOURCES } from "./sources";
import type { PresentedMention } from "./present";
import { storyClusterKey } from "./story-cluster";

export function storyIdentityKey(mention: {
  source: SourceId;
  excerpt: string;
  url: string | null;
  storyClusterKey?: string | null;
}): string | null {
  if (!STORY_CLUSTER_SOURCES.has(mention.source)) return null;
  const fromDb = mention.storyClusterKey?.trim();
  if (fromDb) return fromDb;
  return storyClusterKey({ excerpt: mention.excerpt, url: mention.url, title: null });
}

function pickCanonicalStory(group: PresentedMention[]): PresentedMention {
  return [...group].sort((left, right) => {
    const outletDiff = (right.storyOutletCount ?? 1) - (left.storyOutletCount ?? 1);
    if (outletDiff !== 0) return outletDiff;
    const collected = left.collectedAt.localeCompare(right.collectedAt);
    if (collected !== 0) return collected;
    return left.id.localeCompare(right.id);
  })[0]!;
}

/** One logical mention per shared story identity for aggregates (SOV, Ringkasan totals). */
export function dedupeStoryMentions(mentions: readonly PresentedMention[]): PresentedMention[] {
  const passthrough: PresentedMention[] = [];
  const groups = new Map<string, PresentedMention[]>();
  for (const mention of mentions) {
    const key = storyIdentityKey(mention);
    if (!key) {
      passthrough.push(mention);
      continue;
    }
    const list = groups.get(key) ?? [];
    list.push(mention);
    groups.set(key, list);
  }
  const deduped = [...passthrough];
  for (const group of groups.values()) {
    if (group.length === 1) {
      deduped.push(group[0]!);
      continue;
    }
    const distinctSources = new Set(group.map((mention) => mention.source));
    if (distinctSources.size < 2) {
      deduped.push(...group);
      continue;
    }
    deduped.push(pickCanonicalStory(group));
  }
  return deduped;
}