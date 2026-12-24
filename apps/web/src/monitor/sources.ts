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

/** Pantau scheduled sources collected via ScrapeAtlas (google_news uses Serper when configured). */
export const SCRAPEATLAS_SCHEDULED_SOURCES: readonly SourceId[] = [
  "x",
  "threads",
  "instagram",
  "tiktok",
  "youtube",
];

/** Pantau `sumber` URL filter values on Dasbor / Sebutan (all scheduled sources, including unavailable). */
export const PANTAU_SOURCE_FILTER_SOURCES: readonly SourceId[] = ALL_SOURCES;

/** Pantau scheduled sources that participate in cross-outlet story dedup. */
export const STORY_CLUSTER_SOURCES: ReadonlySet<SourceId> = new Set(ALL_SOURCES);

export const SOURCE_NAME: Record<SourceId, string> = {
  x: "X",
  threads: "Threads",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  google_news: "Google News",
};