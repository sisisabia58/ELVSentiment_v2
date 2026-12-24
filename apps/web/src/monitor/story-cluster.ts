import { createHash } from "node:crypto";

const NON_WORD = /[^\p{L}\p{N}\s]+/gu;
const WS = /\s+/u;

export function normalizeStoryText(text: string): string {
  const stripped = text.normalize("NFKC").toLocaleLowerCase("id-ID").replace(NON_WORD, " ");
  return stripped.split(WS).filter((part) => part.length > 0).join(" ");
}

export function storyClusterKey(input: {
  title?: string | null;
  url?: string | null;
  excerpt: string;
}): string | null {
  const basis = (input.title?.trim() || input.excerpt?.trim()) ?? "";
  if (!basis) return null;
  const normalized = normalizeStoryText(basis);
  if (normalized.length < 8) return null;
  return createHash("sha256").update(normalized, "utf8").digest("hex").slice(0, 32);
}

export function storyOutletLabel(count: number): string | null {
  if (count < 2) return null;
  return `${count} media meliput`;
}