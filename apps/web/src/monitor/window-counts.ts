import type { PresentedMention } from "./present";
import { mentionInWindow } from "./range";
import { dedupeStoryMentions } from "./story-dedupe";

export function includedBucketMentions(
  mentions: readonly PresentedMention[],
  start: Date,
  end: Date,
  source: string,
): PresentedMention[] {
  const included = mentions.filter((mention) => {
    if (mention.bucket !== "included") return false;
    if (source !== "" && source !== "all" && mention.source !== source) return false;
    return mentionInWindow(mention, start, end);
  });
  return dedupeStoryMentions(included);
}