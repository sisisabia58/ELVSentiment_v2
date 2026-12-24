export type SourceId =
  | "x"
  | "threads"
  | "instagram"
  | "tiktok"
  | "youtube"
  | "google_news";

export const ALL_SOURCES: readonly SourceId[] = [
  "x",
  "threads",
  "instagram",
  "tiktok",
  "youtube",
  "google_news",
];

/** Pantau scheduled collection via ScrapeAtlas today (google_news reserved; no SA route). */
export const SCRAPEATLAS_SCHEDULED_SOURCES: readonly SourceId[] = [
  "x",
  "threads",
  "instagram",
  "tiktok",
  "youtube",
];

export const SOURCE_NAME: Record<SourceId, string> = {
  x: "X",
  threads: "Threads",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  google_news: "Google News",
};