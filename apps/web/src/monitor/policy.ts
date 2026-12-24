import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ProjectLens } from "../domain/lens";
import type { ScoringPolicy } from "../domain/routing";
import type { Queryable } from "../db/migrate";
import { loadProviderSettings } from "./search/provider-settings";
import type { SourceId } from "./sources";

export { ALL_SOURCES, SOURCE_NAME, type SourceId } from "./sources";

export const PROPOSED_RELEVANCE_EXCLUDE_MAX = 0.35;
export const PROPOSED_RELEVANCE_INCLUDE_MIN = 0.75;
export const PROPOSED_SENTIMENT_CONFIDENCE_MIN = 0.7;
export const PROPOSED_TOPIC_NOUL_MIN = 0.65;
export const PROPOSED_ATTENTION_NEGATIVE_CONFIDENCE_MIN = 0.85;

type LaunchApprovals = {
  scoring_policy?: boolean;
  topic_labels?: boolean;
  topic_counting?: boolean;
  high_impact?: boolean;
};

type TopicLabelRow = { id?: string; label?: string; instructions?: string };

type TopicFile = { approved?: boolean; fallbackId?: string | null; labels?: TopicLabelRow[] };

type BrandMediaTopicFile = TopicFile & { sample?: boolean };

function readBrandMediaTopicFile(): BrandMediaTopicFile {
  return readJson<BrandMediaTopicFile>("topic-labels-brand-media.json");
}

/** Sample list for lens QA; scoring and counts use it while `approved` stays false. */
export function brandMediaSampleTopicListActive(file: BrandMediaTopicFile = readBrandMediaTopicFile()): boolean {
  return file.sample === true && file.approved !== true && topicLabelsFromFile(file.labels).length > 0;
}

function readJson<T>(name: string): T {
  const configDir = process.env.CONFIG_DIR?.trim();
  const file = configDir
    ? path.join(configDir, name)
    : path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../../config", name);
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

function topicLabelsFromFile(labels: TopicLabelRow[] | undefined): { id: string; label: string }[] {
  if (!Array.isArray(labels)) return [];
  const mapped: { id: string; label: string }[] = [];
  for (const row of labels) {
    const id = row.id?.trim();
    if (!id) continue;
    mapped.push({ id, label: row.label?.trim() || id });
  }
  return mapped;
}

function topicQuestionsFromFile(
  labels: TopicLabelRow[] | undefined,
  fallbackId: string | null,
): { id: string; instructions: string }[] {
  if (!Array.isArray(labels)) return [];
  const questions: { id: string; instructions: string }[] = [];
  for (const row of labels) {
    const id = row.id?.trim();
    if (!id || id === fallbackId) continue;
    const instructions = row.instructions?.trim();
    if (!instructions) continue;
    questions.push({ id, instructions });
  }
  return questions;
}

function scoringPolicyFromConfig(
  topics: TopicFile,
  approvals: LaunchApprovals,
  options?: { sampleScoring?: boolean },
): ScoringPolicy {
  const fallbackTopicId = topics.fallbackId ?? null;
  const sampleScoring = options?.sampleScoring === true;
  const approved = sampleScoring
    ? approvals.scoring_policy === true
    : approvals.scoring_policy === true && approvals.topic_labels === true && topics.approved === true;
  return {
    approved,
    relevanceExcludeMax: PROPOSED_RELEVANCE_EXCLUDE_MAX,
    relevanceIncludeMin: PROPOSED_RELEVANCE_INCLUDE_MIN,
    sentimentConfidenceMin: PROPOSED_SENTIMENT_CONFIDENCE_MIN,
    topicNoulMin: PROPOSED_TOPIC_NOUL_MIN,
    attentionNegativeConfidenceMin: PROPOSED_ATTENTION_NEGATIVE_CONFIDENCE_MIN,
    fallbackTopicId,
  };
}

export function readMonitorPolicy(): {
  scoring: ScoringPolicy;
  topicLabels: { id: string; label: string }[];
  topicQuestions: { id: string; instructions: string }[];
  topicCountingApproved: boolean;
  highImpact: boolean;
} {
  return readMonitorPolicyForLens("customer_voice");
}

export function readMonitorPolicyForLens(lens: ProjectLens): {
  scoring: ScoringPolicy;
  topicLabels: { id: string; label: string }[];
  topicQuestions: { id: string; instructions: string }[];
  topicCountingApproved: boolean;
  highImpact: boolean;
} {
  const approvals = readJson<LaunchApprovals>("launch-approvals.json");
  if (lens === "brand_media") {
    const topics = readBrandMediaTopicFile();
    const sampleActive = brandMediaSampleTopicListActive(topics);
    const fallbackTopicId = topics.fallbackId ?? null;
    const topicLabels = sampleActive ? topicLabelsFromFile(topics.labels) : [];
    return {
      scoring: scoringPolicyFromConfig(topics, approvals, { sampleScoring: sampleActive }),
      topicLabels,
      topicQuestions: sampleActive ? topicQuestionsFromFile(topics.labels, fallbackTopicId) : [],
      topicCountingApproved: sampleActive,
      highImpact: approvals.high_impact === true,
    };
  }
  const topics = readJson<TopicFile>("topic-labels.json");
  const fallbackTopicId = topics.fallbackId ?? null;
  return {
    scoring: scoringPolicyFromConfig(topics, approvals),
    topicLabels: topicLabelsFromFile(topics.labels),
    topicQuestions: topicQuestionsFromFile(topics.labels, fallbackTopicId),
    topicCountingApproved: approvals.topic_counting === true,
    highImpact: approvals.high_impact === true,
  };
}

export function lensDashboardCopy(lens: ProjectLens): {
  topicsTitle: string;
  topicsSubtitle: string;
  topicsEmpty: string;
  shareTitle: string;
  shareSubtitle: string;
} {
  if (lens === "brand_media") {
    if (brandMediaSampleTopicListActive()) {
      return {
        topicsTitle: "Topik teratas",
        topicsSubtitle: "Daftar contoh untuk uji lensa Merek & Media—belum disetujui.",
        topicsEmpty: "Belum ada topik dalam rentang ini.",
        shareTitle: "Pangsa sebutan terkumpul",
        shareSubtitle: "Bagian dari sebutan yang terkumpul (bukan total pasar)",
      };
    }
    return {
      topicsTitle: "Topik teratas",
      topicsSubtitle: "",
      topicsEmpty:
        "Daftar topik Merek & Media menunggu persetujuan. Sementara ini, lihat sentimen dan pangsa sebutan terkumpul.",
      shareTitle: "Pangsa sebutan terkumpul",
      shareSubtitle: "Bagian dari sebutan yang terkumpul (bukan total pasar)",
    };
  }
  return {
    topicsTitle: "Topik teratas",
    topicsSubtitle:
      "Satu sebutan dapat memiliki lebih dari satu topik; jumlah topik dapat melebihi jumlah sebutan.",
    topicsEmpty: "Belum ada topik yang dapat ditampilkan.",
    shareTitle: "Pangsa sebutan terkumpul",
    shareSubtitle: "Bagian dari sebutan yang terkumpul (bukan total pasar)",
  };
}

export function reviewTopicChoices(
  policy: ReturnType<typeof readMonitorPolicy> = readMonitorPolicy(),
): { id: string; label: string }[] {
  const fallback = policy.scoring.fallbackTopicId;
  if (!fallback || policy.topicLabels.some((topic) => topic.id === fallback)) return policy.topicLabels;
  return [...policy.topicLabels, { id: fallback, label: "Lainnya" }];
}

function serperApiKeyConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env.SERPER_API_KEY?.trim());
}

export function sourceCredentials(
  env: Record<string, string | undefined> = process.env,
): Record<SourceId, boolean> {
  const scrapeatlas = Boolean(env.SCRAPEATLAS_API_KEY?.trim());
  const serper = serperApiKeyConfigured(env);
  return {
    x: scrapeatlas,
    threads: scrapeatlas,
    instagram: scrapeatlas,
    tiktok: scrapeatlas,
    youtube: scrapeatlas,
    google_news: serper,
  };
}

export async function loadScheduledSourceAvailability(db: Queryable): Promise<Record<SourceId, boolean>> {
  const credentials = sourceCredentials();
  if (!credentials.threads) return credentials;
  const policy = readJson<{ approved?: boolean; mode?: string }>("credential-policy.json");
  if (policy.approved !== true || policy.mode !== "shared_operator") {
    return {
      x: false,
      threads: false,
      instagram: false,
      tiktok: false,
      youtube: false,
      google_news: false,
    };
  }
  const settings = await loadProviderSettings(db);
  const scrapeatlas = Boolean(process.env.SCRAPEATLAS_API_KEY?.trim());
  return {
    x: scrapeatlas && settings.x.provider === "scrapeatlas",
    threads: scrapeatlas && settings.threads.provider === "scrapeatlas",
    instagram: scrapeatlas && settings.instagram.provider === "scrapeatlas",
    tiktok: scrapeatlas && settings.tiktok.provider === "scrapeatlas",
    youtube: scrapeatlas && settings.youtube.provider === "scrapeatlas",
    google_news: serperApiKeyConfigured(process.env),
  };
}
