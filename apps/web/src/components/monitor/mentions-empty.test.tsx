// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PresentedMention } from "@/monitor/present";
import type { Workspace } from "@/monitor/load";
import { buildTopicCrisisViews } from "@/monitor/crisis-load";
import { MentionsScreen } from "./mentions-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(cleanup);

function textMatchSummaryLine() {
  const line = [...document.querySelectorAll("p.tabular-nums")].find((node) => (node.textContent ?? "").includes("Cocok teks"));
  return line?.textContent ?? "";
}

const defaultSourceHealth: Workspace["sources"] = [
  { source: "x", state: "ready", detail: "", lastSuccessAt: null, configured: true },
  { source: "threads", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
  { source: "instagram", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
  { source: "tiktok", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
  { source: "youtube", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
  { source: "google_news", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
];

function workspace(configured: boolean): Workspace {
  return {
    email: "rina@pakgembus.example",
    displayName: "Rina",
    initials: "R",
    projects: [],
    project: {
      id: "p1",
      name: "Kedai Contoh",
      initials: "KC",
      sources: ["x", "threads"],
      schedule: { mode: "off", intervalHours: 6 },
      nextRunAt: null,
      lastCollectedAt: null,
      keywordCount: 1,
    },
    projectMissing: false,
    mentions: [],
    sources: [
      { source: "x", state: configured ? "ready" : "unavailable", detail: "", lastSuccessAt: null, configured },
      { source: "threads", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
    ],
    jobs: [],
    pending: 0,
    failed: 0,
    latestStatus: null,
    lastCollectedAt: null,
    control: { manualBlocked: false, retryAt: null, lastSeenAt: null, inProgress: false },
    keywords: ["kedai"],
    keywordIntents: { kedai: "phrase" },
    keywordRoles: { kedai: "brand" },
    lens: "customer_voice",
    topicLabels: [],
    topicCountingApproved: false,
    highImpact: false,
    credentials: { x: configured, threads: false },
  };
}

describe("mention empty state", () => {
  it("does not ask for a first run when collection cannot start", () => {
    render(<MentionsScreen workspace={workspace(false)} now="2026-11-01T00:00:00.000Z" mode="sebutan" page={1} range="7" source="" query="" />);
    expect(screen.getByText("Data akan muncul setelah pengumpulan aktif.")).toBeTruthy();
    expect(screen.queryByText("Jalankan pengumpulan pertama untuk melihat hasil.")).toBeNull();
  });

  it("still asks for a first run when a selected source can run", () => {
    render(<MentionsScreen workspace={workspace(true)} now="2026-11-01T00:00:00.000Z" mode="sebutan" page={1} range="7" source="" query="" />);
    expect(screen.getByText("Jalankan pengumpulan pertama untuk melihat hasil.")).toBeTruthy();
  });
});

function complaint(): PresentedMention {
  return {
    id: "m1",
    source: "threads",
    excerpt: "Kopinya enak, tetapi saya ditagih dua kali.",
    url: "https://www.threads.com/@owner/post/direct",
    authorLabel: "Pemilik",
    handle: "@owner",
    initials: "P",
    postedAt: "2026-11-01T00:00:00.000Z",
    collectedAt: "2026-11-01T00:00:00.000Z",
    occurredAt: "2026-11-01T00:00:00.000Z",
    read: false,
    bucket: "included",
    sentiment: "mixed",
    relevance: "relevant",
    topics: [],
    relevanceConfidence: null,
    sentimentConfidence: null,
    corrected: false,
    confirmed: false,
    correctionAt: null,
    originalSentiment: "mixed",
    originalRelevance: "relevant",
    uncertainFields: [],
    needsAttention: true,
    attentionUnread: true,
    attentionId: null,
    sourcePostUnavailable: false,
    scoringStatus: "succeeded",
    textMatch: "literal_match",
    keywordRolesMatched: ["brand"],
    matchedVariants: ["kedai"],
    triage: {
      status: "completed",
      origin: "opencode",
      reason: "firsthand_complaint",
      sentiment: "mixed",
      issueCategory: "payment",
      verifiedExcerpt: "saya ditagih dua kali",
    },
  };
}

it("shows the same included-bucket label the dashboard uses", () => {
  const mention = {
    ...complaint(),
    id: "included-1",
    bucket: "included" as const,
    needsAttention: false,
  };
  render(<MentionsScreen workspace={{ ...workspace(true), mentions: [mention] }} now="2026-11-01T00:00:00.000Z" mode="sebutan" page={1} range="7" source="" query="" />);
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
});

const topicLabels = [
  { id: "isu-produk", label: "Isu produk" },
  { id: "reputasi", label: "Reputasi" },
  { id: "lainnya", label: "Lainnya" },
];

function mentionWithTopic(id: string, sentiment: PresentedMention["sentiment"], topicId: string, source: PresentedMention["source"] = "threads") {
  return {
    ...complaint(),
    id,
    source,
    sentiment,
    originalSentiment: sentiment,
    needsAttention: sentiment === "negative",
    topics: [topicId],
    excerpt: `Ulasan ${id}`,
  };
}

it("shows Tidak tersedia instead of zero sebutan when Google News is unavailable", () => {
  const mentions = [mentionWithTopic("ig", "neutral", "isu-produk", "instagram")];
  const ws: Workspace = {
    ...workspace(true),
    mentions,
    topicLabels,
    sources: [
      { source: "x", state: "ready", detail: "", lastSuccessAt: null, configured: true },
      { source: "threads", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
      { source: "instagram", state: "ready", detail: "", lastSuccessAt: null, configured: true },
      { source: "tiktok", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
      { source: "youtube", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
      { source: "google_news", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
    ],
    credentials: {
      x: true,
      threads: false,
      instagram: true,
      tiktok: false,
      youtube: false,
      google_news: false,
    },
  };
  render(
    <MentionsScreen
      workspace={ws}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source="google_news"
      query=""
    />,
  );
  expect(screen.getByText("Tidak tersedia")).toBeTruthy();
  expect(screen.getByText(/konfigurasi Serper/)).toBeTruthy();
  expect(screen.queryByText("0 sebutan termasuk")).toBeNull();
  expect(screen.queryByText(/Belum ada sebutan yang ditemukan pada rentang ini/)).toBeNull();
  expect(screen.queryByRole("link", { name: "Google News" })).toBeNull();
});

it("hides Google News in the source filter row when not configured", () => {
  const mentions = [mentionWithTopic("a", "positive", "isu-produk")];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels, sources: defaultSourceHealth }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
    />,
  );
  const group = screen.getByRole("group", { name: "Sumber" });
  expect(group).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Google News" })).toBeNull();
});

it("renders Google News in the source filter row when configured", () => {
  const mentions = [mentionWithTopic("a", "positive", "isu-produk")];
  const sources: Workspace["sources"] = defaultSourceHealth.map((item) =>
    item.source === "google_news" ? { ...item, configured: true, state: "ready" } : item,
  );
  render(
    <MentionsScreen
      workspace={{
        ...workspace(true),
        mentions,
        topicLabels,
        sources,
        credentials: { ...workspace(true).credentials, google_news: true },
      }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
    />,
  );
  const group = screen.getByRole("group", { name: "Sumber" });
  expect(group).toBeTruthy();
  expect(screen.getByRole("link", { name: "Google News" }).getAttribute("href")).toContain("sumber=google_news");
});

it("applies google_news source filter without treating the param as all sources", () => {
  const mentions = [
    mentionWithTopic("gn", "neutral", "isu-produk", "google_news"),
    mentionWithTopic("ig", "neutral", "isu-produk", "instagram"),
  ];
  const sources: Workspace["sources"] = defaultSourceHealth.map((item) =>
    item.source === "google_news" ? { ...item, configured: true, state: "ready" } : item,
  );
  render(
    <MentionsScreen
      workspace={{
        ...workspace(true),
        mentions,
        topicLabels,
        sources,
        credentials: { ...workspace(true).credentials, google_news: true },
      }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source="google_news"
      query=""
    />,
  );
  expect(screen.getByRole("link", { name: "Google News" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
});

it("aligns counts when google_news combines with topik and sentiment", () => {
  const mentions = [
    mentionWithTopic("match", "negative", "reputasi", "google_news"),
    mentionWithTopic("wrong-sentiment", "positive", "reputasi", "google_news"),
    mentionWithTopic("wrong-source", "negative", "reputasi", "instagram"),
    mentionWithTopic("wrong-topic", "negative", "isu-produk", "google_news"),
  ];
  const sources: Workspace["sources"] = defaultSourceHealth.map((item) =>
    item.source === "google_news" ? { ...item, configured: true, state: "ready" } : item,
  );
  render(
    <MentionsScreen
      workspace={{
        ...workspace(true),
        mentions,
        topicLabels,
        sources,
        credentials: { ...workspace(true).credentials, google_news: true },
      }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source="google_news"
      sentiment="negative"
      query=""
      topik="Reputasi"
    />,
  );
  expect(screen.getByRole("link", { name: "Google News" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByRole("link", { name: "Reputasi" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByRole("link", { name: "Negatif" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
});

it("renders topic filter chips and marks the active topik", () => {
  const mentions = [mentionWithTopic("a", "positive", "isu-produk"), mentionWithTopic("b", "neutral", "reputasi")];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      topik="Isu produk"
    />,
  );
  const group = screen.getByRole("group", { name: "Topik" });
  expect(group).toBeTruthy();
  expect(screen.getByRole("link", { name: "Isu produk" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByRole("link", { name: "Semua topik" }).getAttribute("aria-current")).toBeNull();
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
});

it("aligns header, match line, and footer when topic combines with source and sentiment", () => {
  const mentions = [
    mentionWithTopic("match", "negative", "reputasi", "instagram"),
    mentionWithTopic("wrong-sentiment", "positive", "reputasi", "instagram"),
    mentionWithTopic("wrong-source", "negative", "reputasi", "threads"),
    mentionWithTopic("wrong-topic", "negative", "isu-produk", "instagram"),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source="instagram"
      sentiment="negative"
      query=""
      topik="Reputasi"
    />,
  );
  expect(screen.getByRole("link", { name: "Reputasi" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByRole("link", { name: "Negatif" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByRole("link", { name: "Instagram" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
  expect(textMatchSummaryLine()).toBe("Kandidat 1 · Cocok teks 1 · Belum pasti 0");
});

it("shows Hapus filter when topik is active and clearing restores the full list", () => {
  const mentions = [
    mentionWithTopic("a", "positive", "isu-produk"),
    mentionWithTopic("b", "neutral", "reputasi"),
  ];
  const { rerender } = render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      topik="Reputasi"
    />,
  );
  expect(screen.getByRole("link", { name: "Hapus filter" }).getAttribute("href")).toContain("/sebutan?");
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
  rerender(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
    />,
  );
  expect(screen.getByText("2 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–2 dari 2 sebutan/)).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Hapus filter" })).toBeNull();
});

function mentionWithTextMatch(
  id: string,
  textMatch: PresentedMention["textMatch"],
  overrides: Partial<PresentedMention> = {},
): PresentedMention {
  return {
    ...mentionWithTopic(id, "neutral", "isu-produk"),
    textMatch,
    ...overrides,
  };
}

it("filters Sebutan by cocok_teks belum_pasti and aligns summary with footer", () => {
  const mentions = [
    mentionWithTextMatch("literal", "literal_match"),
    mentionWithTextMatch("legacy", "legacy_unassessed"),
    mentionWithTextMatch("unknown", "unknown_text"),
    mentionWithTextMatch("tidak", "no_literal_match"),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      cocokTeks="belum_pasti"
    />,
  );
  expect(screen.getByRole("link", { name: "Belum pasti" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByText("2 sebutan termasuk")).toBeTruthy();
  expect(textMatchSummaryLine()).toBe("Kandidat 2 · Cocok teks 0 · Belum pasti 2");
  expect(screen.getByText(/1–2 dari 2 sebutan/)).toBeTruthy();
  expect(screen.getByText("Cocok teks belum dinilai")).toBeTruthy();
  expect(screen.queryAllByRole("listitem")).toHaveLength(2);
});

it("combines cocok_teks with source, sentiment, and topik filters", () => {
  const mentions = [
    mentionWithTextMatch("match", "legacy_unassessed", {
      sentiment: "negative",
      topics: ["reputasi"],
      source: "instagram",
      needsAttention: true,
    }),
    mentionWithTextMatch("wrong-text", "literal_match", {
      sentiment: "negative",
      topics: ["reputasi"],
      source: "instagram",
    }),
    mentionWithTextMatch("wrong-sentiment", "legacy_unassessed", {
      sentiment: "positive",
      topics: ["reputasi"],
      source: "instagram",
    }),
    mentionWithTextMatch("wrong-topic", "legacy_unassessed", {
      sentiment: "negative",
      topics: ["isu-produk"],
      source: "instagram",
    }),
    mentionWithTextMatch("wrong-source", "legacy_unassessed", {
      sentiment: "negative",
      topics: ["reputasi"],
      source: "threads",
    }),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source="instagram"
      sentiment="negative"
      topik="Reputasi"
      query=""
      cocokTeks="belum_pasti"
    />,
  );
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(textMatchSummaryLine()).toBe("Kandidat 1 · Cocok teks 0 · Belum pasti 1");
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
});

it("links summary counts to cocok_teks filters on Sebutan", () => {
  const mentions = [
    mentionWithTextMatch("legacy", "legacy_unassessed"),
    mentionWithTextMatch("literal", "literal_match"),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
    />,
  );
  const links = screen.getAllByRole("link").map((node) => node.getAttribute("href") ?? "");
  expect(links.some((href) => href.includes("cocok_teks=cocok"))).toBe(true);
  expect(links.some((href) => href.includes("cocok_teks=belum_pasti"))).toBe(true);
});

it("keeps Google News unavailable empty state when cocok_teks is active", () => {
  const mentions = [mentionWithTextMatch("ig", "legacy_unassessed", { source: "instagram" })];
  const ws: Workspace = {
    ...workspace(true),
    mentions,
    topicLabels,
    sources: [
      { source: "x", state: "ready", detail: "", lastSuccessAt: null, configured: true },
      { source: "google_news", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
    ],
    credentials: { x: true, threads: false, google_news: false },
  };
  render(
    <MentionsScreen
      workspace={ws}
      now="2026-11-01T00:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source="google_news"
      query=""
      cocokTeks="belum_pasti"
    />,
  );
  expect(screen.getByText("Tidak tersedia")).toBeTruthy();
  expect(screen.queryByText(/1–1 dari/)).toBeNull();
});

it("matches the included-bucket header to sentiment and other list filters", () => {
  const now = "2026-11-01T00:00:00.000Z";
  const mentions = (
    [
      ["positif", "positive"],
      ["netral", "neutral"],
      ["negatif", "negative"],
      ["positif-2", "positive"],
      ["netral-2", "neutral"],
    ] as const
  ).map(([id, sentiment]) => ({
    ...complaint(),
    id,
    sentiment,
    originalSentiment: sentiment,
    needsAttention: sentiment === "negative",
    excerpt: `Ulasan ${id}`,
  }));
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions }}
      now={now}
      mode="sebutan"
      page={1}
      range="7"
      source=""
      sentiment="negative"
      query=""
    />,
  );
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
  expect(textMatchSummaryLine()).toBe("Kandidat 1 · Cocok teks 1 · Belum pasti 0");
});

it("shows a mixed complaint and verified evidence on the attention route", () => {
  const mention = complaint();
  render(<MentionsScreen
    workspace={{ ...workspace(true), mentions: [mention] }}
    now="2026-11-01T00:00:00.000Z"
    mode="perlu-perhatian"
    page={1}
    range="7"
    source=""
    query=""
    reviewId="m1"
  />);
  expect(screen.getByRole("link", { name: "Tinjau penilaian" }).getAttribute("href")).toContain("/perlu-perhatian?");
  expect(screen.getByRole("link", { name: /Lihat postingan asli/ }).getAttribute("href")).toBe(mention.url);
  expect((screen.getByRole("radio", { name: "Campuran" }) as HTMLInputElement).checked).toBe(true);
  expect(screen.getByText("Penilaian AI · Campuran")).toBeTruthy();
  expect(screen.getByText("Keluhan langsung dengan kutipan terverifikasi")).toBeTruthy();
  expect(screen.getByText("saya ditagih dua kali").tagName).toBe("BLOCKQUOTE");
  expect(screen.getAllByText("Pembayaran")).toHaveLength(2);
});

it("uses the manual route date in review queues while keeping the post date and counts", () => {
  const auto = complaint();
  const now = "2026-11-26T10:00:00.000Z";
  const attention: PresentedMention = { ...auto, manualRoute: { destination: "attention", routedAt: now } };
  const ambiguous: PresentedMention = {
    ...auto, bucket: "not_sure", needsAttention: false, attentionUnread: false,
    manualRoute: { destination: "ambiguous", routedAt: now },
  };
  const props = { now, page: 1, range: "7", source: "", query: "" };
  const view = (mode: "perlu-perhatian" | "belum-yakin" | "sebutan", mention: PresentedMention) =>
    <MentionsScreen {...props} mode={mode} workspace={{ ...workspace(true), mentions: [mention] }} />;
  const { rerender } = render(view("perlu-perhatian", attention));
  expect(screen.getByText("1–1 dari 1 sebutan")).toBeTruthy();
  expect(screen.getByText("Rute manual: Perlu perhatian")).toBeTruthy();
  expect(document.querySelector("time")?.dateTime).toBe(auto.postedAt);

  rerender(view("belum-yakin", ambiguous));
  expect(screen.getByText("1–1 dari 1 sebutan")).toBeTruthy();
  expect(screen.getByText("Rute manual: Belum yakin")).toBeTruthy();
  rerender(view("perlu-perhatian", ambiguous));
  expect(screen.queryByText(auto.excerpt)).toBeNull();
  rerender(view("sebutan", attention));
  expect(screen.queryByText(auto.excerpt)).toBeNull();
  rerender(view("perlu-perhatian", auto));
  expect(screen.queryByText(auto.excerpt)).toBeNull();
});

it.each([
  ["perlu-perhatian", "attention"],
  ["belum-yakin", "ambiguous"],
] as const)("puts a recently routed older post on the first %s page ahead of automatic entries", (mode, destination) => {
  const auto = {
    ...complaint(),
    bucket: destination === "attention" ? "included" as const : "not_sure" as const,
    needsAttention: destination === "attention",
  };
  const now = "2026-11-26T10:00:00.000Z";
  const oldPost = {
    ...auto, id: "older-post", excerpt: "Unggahan lama dipindah hari ini",
    postedAt: "2026-09-07T10:00:00.000Z", manualRoute: { destination, routedAt: now },
  };
  const automaticPosts = Array.from({ length: 10 }, (_, index) => ({
    ...auto, id: `auto-${index}`, excerpt: `Otomatis ${index + 1}`,
    postedAt: "2026-11-25T10:00:00.000Z",
  }));
  render(<MentionsScreen
    now={now} page={1} range="7" source="" query="" mode={mode}
    workspace={{ ...workspace(true), mentions: [...automaticPosts, oldPost] }}
  />);
  const rows = screen.getAllByRole("listitem").filter((row) => row.querySelector("time"));
  expect(rows).toHaveLength(10);
  expect(rows[0].textContent).toContain(oldPost.excerpt);
  expect(rows[0].querySelector("time")?.dateTime).toBe(oldPost.postedAt);
  expect(rows[1].textContent).toContain(automaticPosts[0].excerpt);
  expect(rows[9].textContent).toContain(automaticPosts[8].excerpt);
  expect(screen.getByText("1–10 dari 11 sebutan")).toBeTruthy();
});

it("filters Sebutan to crisis-evidence mention ids and aligns header, summary, and footer", () => {
  const mentions = [
    mentionWithTopic("neg-a", "negative", "reputasi"),
    mentionWithTopic("neg-b", "negative", "reputasi"),
    mentionWithTopic("neg-c", "negative", "reputasi"),
    mentionWithTopic("other-topic", "negative", "isu-produk"),
    mentionWithTopic("positive-same", "positive", "reputasi"),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      topik="Reputasi"
      buktiKrisis
      crisisEvidenceIds={["neg-a", "neg-b", "neg-c"]}
    />,
  );
  expect(screen.getByText(/aturan krisis untuk topik ini/)).toBeTruthy();
  expect(screen.getByText("3 sebutan termasuk")).toBeTruthy();
  expect(textMatchSummaryLine()).toBe("Kandidat 3 · Cocok teks 3 · Belum pasti 0");
  expect(screen.getByText(/1–3 dari 3 sebutan/)).toBeTruthy();
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
  expect(screen.getByRole("link", { name: "Hapus filter" })).toBeTruthy();
  const buktiGroup = screen.getByRole("group", { name: "Bukti aturan" });
  expect(screen.getByRole("link", { name: "Bukti aturan" }).getAttribute("aria-current")).toBe("true");
  const semuaBukti = [...buktiGroup.querySelectorAll("a")].find((node) => node.textContent === "Semua");
  expect(semuaBukti?.getAttribute("href")).not.toContain("bukti_krisis=");
  expect(semuaBukti?.getAttribute("href")).toContain("topik=");
  expect(screen.getByRole("link", { name: "Reputasi" }).getAttribute("aria-current")).toBe("true");
});

it("marks Bukti aturan chip active and Semua clears bukti_krisis only", () => {
  const mentions = [
    mentionWithTopic("neg-a", "negative", "reputasi"),
    mentionWithTopic("neg-b", "negative", "reputasi"),
    mentionWithTopic("extra", "negative", "reputasi"),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="30"
      source=""
      sentiment="negative"
      topik="Reputasi"
      query=""
      buktiKrisis
      crisisEvidenceIds={["neg-a", "neg-b"]}
    />,
  );
  expect(screen.getByText("2 sebutan termasuk")).toBeTruthy();
  const buktiGroup = screen.getByRole("group", { name: "Bukti aturan" });
  const semua = [...buktiGroup.querySelectorAll("a")].find((node) => node.textContent === "Semua");
  expect(semua?.getAttribute("href")).not.toContain("bukti_krisis=");
  expect(semua?.getAttribute("href")).toContain("topik=");
  expect(semua?.getAttribute("href")).toContain("rentang=30");
  expect(semua?.getAttribute("href")).not.toContain("sumber=");
  expect(semua?.getAttribute("href")).toContain("sentimen=negative");
  const buktiChipHref = screen.getByRole("link", { name: "Bukti aturan" }).getAttribute("href") ?? "";
  expect(buktiChipHref).not.toContain("bukti_krisis=1");
});

it("widens list when bukti_krisis is off while keeping topik", () => {
  const mentions = [
    mentionWithTopic("neg-a", "negative", "reputasi"),
    mentionWithTopic("neg-b", "negative", "reputasi"),
    mentionWithTopic("extra", "negative", "reputasi"),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      topik="Reputasi"
      crisisEvidenceIds={["neg-a", "neg-b"]}
    />,
  );
  expect(screen.getByText("3 sebutan termasuk")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Bukti aturan" }).getAttribute("aria-current")).not.toBe("true");
});

it("combines crisis-evidence filter with cocok_teks and sentiment", () => {
  const mentions = [
    mentionWithTextMatch("match", "literal_match", {
      sentiment: "negative",
      topics: ["reputasi"],
      needsAttention: true,
    }),
    mentionWithTextMatch("legacy", "legacy_unassessed", {
      sentiment: "negative",
      topics: ["reputasi"],
      needsAttention: true,
    }),
    mentionWithTextMatch("positive", "literal_match", {
      sentiment: "positive",
      topics: ["reputasi"],
    }),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      sentiment="negative"
      topik="Reputasi"
      query=""
      cocokTeks="belum_pasti"
      buktiKrisis
      crisisEvidenceIds={["match", "legacy"]}
    />,
  );
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(textMatchSummaryLine()).toBe("Kandidat 1 · Cocok teks 0 · Belum pasti 1");
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
});

it("shows crisis-rule empty copy instead of rentang copy when bukti_krisis has no counting rows", () => {
  const mentions = [mentionWithTopic("old", "negative", "reputasi")];
  const old = { ...mentions[0]!, postedAt: "2026-09-01T08:00:00.000Z", collectedAt: "2026-09-01T09:00:00.000Z" };
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions: [old], topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      topik="Reputasi"
      buktiKrisis
      crisisEvidenceIds={[]}
    />,
  );
  expect(screen.getByText("Tidak ada sebutan yang dihitung pada aturan krisis untuk topik ini.")).toBeTruthy();
  expect(screen.queryByText(/Belum ada sebutan yang ditemukan pada rentang ini/)).toBeNull();
});

it("keeps Google News unavailable empty state when crisis-evidence filter is active", () => {
  const mentions = [mentionWithTopic("gn", "negative", "reputasi", "instagram")];
  const ws: Workspace = {
    ...workspace(true),
    mentions,
    topicLabels,
    sources: [
      { source: "x", state: "ready", detail: "", lastSuccessAt: null, configured: true },
      { source: "google_news", state: "unavailable", detail: "", lastSuccessAt: null, configured: false },
    ],
    credentials: { x: true, threads: false, google_news: false },
  };
  render(
    <MentionsScreen
      workspace={ws}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source="google_news"
      query=""
      topik="Reputasi"
      buktiKrisis
      crisisEvidenceIds={["gn"]}
    />,
  );
  expect(screen.getByText("Tidak tersedia")).toBeTruthy();
  expect(screen.queryByText(/1–1 dari/)).toBeNull();
});

function mentionWithStoredPhrases(id: string, stored: string[], sentiment: PresentedMention["sentiment"] = "negative") {
  return {
    ...mentionWithTopic(id, sentiment, "reputasi"),
    negativeTriggerPhrases: stored,
    storedNegativeTriggerPhrases: stored,
  };
}

it("renders Frasa pemicu filter chips with Ada frasa pemicu link", () => {
  const mentions = [mentionWithStoredPhrases("a", ["antreannya panjang"])];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
    />,
  );
  const group = screen.getByRole("group", { name: "Frasa pemicu" });
  expect(group).toBeTruthy();
  const chip = screen.getByRole("link", { name: "Ada frasa pemicu" });
  expect(chip.getAttribute("href")).toContain("ada_frasa_pemicu=1");
  expect(chip.getAttribute("href")).toContain("rentang=7");
});

it("filters ada_frasa_pemicu to included negatives with stored phrases and aligns counts", () => {
  const mentions = [
    mentionWithStoredPhrases("with-phrase", ["antreannya panjang"]),
    {
      ...mentionWithTopic("neg-no-phrase", "negative", "reputasi"),
      negativeTriggerPhrases: [],
      storedNegativeTriggerPhrases: [],
    },
    {
      ...mentionWithTopic("triage-only", "negative", "reputasi"),
      negativeTriggerPhrases: ["kutipan triase"],
      storedNegativeTriggerPhrases: [],
    },
    mentionWithTopic("pos", "positive", "reputasi"),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      adaFrasaPemicu
    />,
  );
  expect(screen.getByRole("link", { name: "Ada frasa pemicu" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "antreannya panjang" }).getAttribute("href")).toContain("frasa=");
});

it("composes ada_frasa_pemicu with sentimen and topik without dropping rentang", () => {
  const mentions = [
    mentionWithStoredPhrases("match", ["antreannya panjang"], "negative"),
    mentionWithStoredPhrases("wrong-sentiment", ["antreannya panjang"], "positive"),
    { ...mentionWithStoredPhrases("wrong-topic", ["antreannya panjang"]), topics: ["isu-produk"] },
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="30"
      source=""
      sentiment="negative"
      topik="Reputasi"
      query=""
      adaFrasaPemicu
    />,
  );
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
});

it("filters by frasa drill-down from phrase chip normalization", () => {
  const mentions = [
    mentionWithStoredPhrases("a", ["Antreannya Panjang"]),
    mentionWithStoredPhrases("b", ["stok habis"]),
  ];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      frasa="antreannya panjang"
    />,
  );
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "stok habis" })).toBeNull();
  const frasaGroup = screen.getByRole("group", { name: "Frasa pemicu" });
  const activePhraseChip = [...frasaGroup.querySelectorAll("a")].find(
    (node) => node.textContent === "antreannya panjang",
  );
  expect(activePhraseChip?.getAttribute("aria-current")).toBe("true");
  expect(screen.getByRole("link", { name: "Ada frasa pemicu" }).getAttribute("aria-current")).not.toBe("true");
});

it("marks frasa filter chip active and Semua clears frasa only from frasa group", () => {
  const mentions = [mentionWithStoredPhrases("a", ["antreannya panjang"])];
  render(
    <MentionsScreen
      workspace={{ ...workspaceWithCompetitor(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="30"
      source="instagram"
      sentiment="negative"
      topik="Reputasi"
      query="kedai"
      frasa="antreannya panjang"
      statusIsu="waspada"
      entitas="merek"
    />,
  );
  const frasaGroup = screen.getByRole("group", { name: "Frasa pemicu" });
  const semua = [...frasaGroup.querySelectorAll("a")].find((node) => node.textContent === "Semua");
  expect(semua?.getAttribute("href")).not.toContain("frasa=");
  expect(semua?.getAttribute("href")).not.toContain("ada_frasa_pemicu=");
  expect(semua?.getAttribute("href")).toContain("rentang=30");
  expect(semua?.getAttribute("href")).toContain("entitas=merek");
  expect(semua?.getAttribute("href")).toContain("status_isu=waspada");
  const adaFrasaHref = screen.getByRole("link", { name: "Ada frasa pemicu" }).getAttribute("href") ?? "";
  expect(adaFrasaHref).toContain("ada_frasa_pemicu=1");
  expect(adaFrasaHref).not.toContain("frasa=");
});

it("row phrase link lands with matching active Frasa pemicu filter chip", () => {
  const mentions = [mentionWithStoredPhrases("a", ["antreannya panjang"])];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      adaFrasaPemicu
    />,
  );
  const rowPhraseHref = screen.getByRole("link", { name: "antreannya panjang" }).getAttribute("href") ?? "";
  expect(rowPhraseHref).toContain("frasa=antreannya");
  expect(rowPhraseHref).not.toContain("ada_frasa_pemicu=");
});

it("shows honest empty copy when ada_frasa_pemicu matches no rows", () => {
  const mentions = [mentionWithTopic("neg", "negative", "reputasi")];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      adaFrasaPemicu
    />,
  );
  expect(screen.getByText("Tidak ada sebutan negatif dengan frasa pemicu tersimpan pada filter ini.")).toBeTruthy();
  expect(screen.queryByText(/antreannya/)).toBeNull();
});

function waspadaFixtureMentions() {
  const nowIso = "2026-11-07T12:00:00.000Z";
  const days = ["2026-11-01", "2026-11-03", "2026-11-05"];
  const onReputasi = days.map((day, index) => ({
    ...mentionWithTopic(`waspada-${index}`, "negative", "reputasi"),
    postedAt: `${day}T08:00:00.000Z`,
    collectedAt: `${day}T09:00:00.000Z`,
    excerpt: `keluhan unik ${index}`,
    url: `https://example.com/${index}`,
  }));
  return {
    nowIso,
    mentions: [...onReputasi, mentionWithTopic("other-topic", "negative", "isu-produk"), mentionWithTopic("pos", "positive", "reputasi")],
    views: buildTopicCrisisViews({
      mentions: onReputasi,
      topicLabels,
      stored: new Map(),
      windowEnd: new Date(nowIso),
    }),
    allViews: buildTopicCrisisViews({
      mentions: [...onReputasi, mentionWithTopic("other-topic", "negative", "isu-produk"), mentionWithTopic("pos", "positive", "reputasi")],
      topicLabels,
      stored: new Map(),
      windowEnd: new Date(nowIso),
    }),
  };
}

it("renders Status isu filter chips with Waspada and Krisis links", () => {
  const { mentions, allViews, nowIso } = waspadaFixtureMentions();
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now={nowIso}
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      crisisViews={allViews}
    />,
  );
  const group = screen.getByRole("group", { name: "Status isu" });
  expect(group).toBeTruthy();
  expect(screen.getByRole("link", { name: "Waspada" }).getAttribute("href")).toContain("status_isu=waspada");
  expect(screen.getByRole("link", { name: "Krisis" }).getAttribute("href")).toContain("status_isu=crisis");
});

it("filters status_isu=waspada to included mentions on Waspada topics and aligns counts", () => {
  const { mentions, allViews, nowIso } = waspadaFixtureMentions();
  const reputasi = allViews.find((row) => row.topicId === "reputasi");
  expect(reputasi?.level).toBe("waspada");
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now={nowIso}
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      statusIsu="waspada"
      crisisViews={allViews}
    />,
  );
  expect(screen.getByRole("link", { name: "Waspada" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByText("4 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–4 dari 4 sebutan/)).toBeTruthy();
});

it("composes status_isu with topik and ada_frasa_pemicu without dropping rentang", () => {
  const { mentions, allViews, nowIso } = waspadaFixtureMentions();
  const withPhrase = {
    ...mentions[0]!,
    negativeTriggerPhrases: ["antreannya panjang"],
    storedNegativeTriggerPhrases: ["antreannya panjang"],
  };
  const all = [withPhrase, ...mentions.slice(1)];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions: all, topicLabels }}
      now={nowIso}
      mode="sebutan"
      page={1}
      range="30"
      source=""
      topik="Reputasi"
      query=""
      statusIsu="waspada"
      adaFrasaPemicu
      crisisViews={allViews}
    />,
  );
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
});

it("intersects status_isu with bukti_krisis evidence ids", () => {
  const { mentions, allViews, nowIso } = waspadaFixtureMentions();
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now={nowIso}
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      topik="Reputasi"
      buktiKrisis
      crisisEvidenceIds={["waspada-0", "waspada-1"]}
      statusIsu="waspada"
      crisisViews={allViews}
    />,
  );
  expect(screen.getByText("2 sebutan termasuk")).toBeTruthy();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(screen.getByRole("link", { name: "Bukti aturan" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByRole("link", { name: "Waspada" }).getAttribute("aria-current")).toBe("true");
  const buktiGroup = screen.getByRole("group", { name: "Bukti aturan" });
  const semua = [...buktiGroup.querySelectorAll("a")].find((node) => node.textContent === "Semua");
  expect(semua?.getAttribute("href")).toContain("status_isu=waspada");
  expect(semua?.getAttribute("href")).not.toContain("bukti_krisis=");
});

it("shows honest empty copy when status_isu=waspada matches no rows", () => {
  const mentions = [mentionWithTopic("solo", "negative", "isu-produk")];
  const views = buildTopicCrisisViews({
    mentions,
    topicLabels,
    stored: new Map(),
    windowEnd: new Date("2026-11-07T12:00:00.000Z"),
  });
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      statusIsu="waspada"
      crisisViews={views}
    />,
  );
  expect(screen.getByText("Tidak ada sebutan pada topik yang saat ini Waspada pada filter ini.")).toBeTruthy();
});

function workspaceWithCompetitor(configured = true): Workspace {
  return {
    ...workspace(configured),
    keywords: ["kedai", "rival"],
    keywordRoles: { kedai: "brand", rival: "competitor" },
  };
}

function brandMention(id: string) {
  return {
    ...mentionWithTopic(id, "neutral", "reputasi"),
    keywordRolesMatched: ["brand"] as const,
    matchedVariants: ["kedai"],
  };
}

function competitorOnlyMention(id: string) {
  return {
    ...mentionWithTopic(id, "negative", "reputasi"),
    keywordRolesMatched: ["competitor"] as const,
    matchedVariants: ["rival"],
    needsAttention: true,
  };
}

it("hides Entitas chips when the project has no competitor keyword", () => {
  const mentions = [brandMention("brand-only")];
  render(
    <MentionsScreen
      workspace={{ ...workspace(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
    />,
  );
  expect(screen.queryByRole("group", { name: "Entitas" })).toBeNull();
});

it("renders Entitas filter chips with Merek and Pesaing links when a competitor exists", () => {
  const mentions = [brandMention("a"), competitorOnlyMention("b")];
  render(
    <MentionsScreen
      workspace={{ ...workspaceWithCompetitor(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
    />,
  );
  const group = screen.getByRole("group", { name: "Entitas" });
  expect(group).toBeTruthy();
  expect(screen.getByRole("link", { name: "Merek" }).getAttribute("href")).toContain("entitas=merek");
  expect(screen.getByRole("link", { name: "Pesaing" }).getAttribute("href")).toContain("entitas=pesaing");
  const semuaInEntitas = [...group.querySelectorAll("a")].find((node) => node.textContent === "Semua");
  expect(semuaInEntitas?.getAttribute("href")).not.toContain("entitas=");
});

it("filters entitas=merek to brand-attributed included rows and marks Merek active", () => {
  const mentions = [brandMention("brand"), competitorOnlyMention("rival")];
  render(
    <MentionsScreen
      workspace={{ ...workspaceWithCompetitor(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      entitas="merek"
    />,
  );
  expect(screen.getByRole("link", { name: "Merek" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  expect(screen.getByText(/1–1 dari 1 sebutan/)).toBeTruthy();
});

it("marks Pesaing active when entitas and kata_kunci arrive from Banding-style deep links", () => {
  const mentions = [brandMention("brand"), competitorOnlyMention("rival")];
  render(
    <MentionsScreen
      workspace={{ ...workspaceWithCompetitor(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="30"
      source=""
      query=""
      topik="Reputasi"
      entitas="pesaing"
      kataKunci="rival"
    />,
  );
  expect(screen.getByRole("link", { name: "Pesaing" }).getAttribute("aria-current")).toBe("true");
  expect(screen.getByRole("link", { name: "Reputasi" }).getAttribute("aria-current")).toBe("true");
  const kataKunciGroup = screen.getByRole("group", { name: "Kata kunci" });
  const keywordChip = [...kataKunciGroup.querySelectorAll("a")].find((node) => node.textContent === "rival");
  expect(keywordChip?.getAttribute("aria-current")).toBe("true");
});

it("clears kata_kunci chip href while keeping entitas and topik", () => {
  const mentions = [
    brandMention("brand"),
    competitorOnlyMention("rival-a"),
    {
      ...competitorOnlyMention("rival-b"),
      id: "rival-b",
      matchedVariants: ["otherrival"],
    },
  ];
  const ws = {
    ...workspaceWithCompetitor(true),
    keywords: ["kedai", "rival", "otherrival"],
    keywordRoles: { kedai: "brand", rival: "competitor", otherrival: "competitor" },
    mentions,
    topicLabels,
  };
  render(
    <MentionsScreen
      workspace={ws}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="30"
      source=""
      query=""
      topik="Reputasi"
      entitas="pesaing"
      kataKunci="rival"
    />,
  );
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  const keywordChip = screen.getByRole("link", { name: "rival" });
  const clearHref = keywordChip.getAttribute("href") ?? "";
  expect(clearHref).not.toContain("kata_kunci=");
  expect(clearHref).toContain("entitas=pesaing");
  expect(clearHref).toContain("topik=Reputasi");
  expect(clearHref).toContain("rentang=30");
});

it("widens list when kata_kunci chip clears keyword-only filter under entitas=pesaing", () => {
  const mentions = [
    competitorOnlyMention("rival-a"),
    {
      ...competitorOnlyMention("rival-b"),
      id: "rival-b",
      matchedVariants: ["otherrival"],
    },
  ];
  const ws = {
    ...workspaceWithCompetitor(true),
    keywords: ["kedai", "rival", "otherrival"],
    keywordRoles: { kedai: "brand", rival: "competitor", otherrival: "competitor" },
    mentions,
    topicLabels,
  };
  const { unmount } = render(
    <MentionsScreen
      workspace={ws}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      entitas="pesaing"
      kataKunci="rival"
    />,
  );
  expect(screen.getByText("1 sebutan termasuk")).toBeTruthy();
  unmount();
  render(
    <MentionsScreen
      workspace={ws}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      entitas="pesaing"
    />,
  );
  expect(screen.getByText("2 sebutan termasuk")).toBeTruthy();
});

it("composes entitas with status_isu without dropping rentang or unrelated params", () => {
  const { mentions, allViews, nowIso } = waspadaFixtureMentions();
  const withCompetitor = {
    ...workspaceWithCompetitor(true),
    mentions: mentions.map((mention) => ({
      ...mention,
      keywordRolesMatched: ["brand"] as const,
      matchedVariants: ["kedai"],
    })),
    topicLabels,
  };
  render(
    <MentionsScreen
      workspace={withCompetitor}
      now={nowIso}
      mode="sebutan"
      page={1}
      range="30"
      source=""
      query=""
      entitas="merek"
      statusIsu="waspada"
      crisisViews={allViews}
    />,
  );
  const waspadaHref = screen.getByRole("link", { name: "Waspada" }).getAttribute("href") ?? "";
  expect(waspadaHref).toContain("status_isu=waspada");
  expect(waspadaHref).toContain("entitas=merek");
  expect(waspadaHref).toContain("rentang=30");
});

it("shows honest empty copy when entitas=pesaing matches no rows", () => {
  const mentions = [brandMention("brand-only")];
  render(
    <MentionsScreen
      workspace={{ ...workspaceWithCompetitor(true), mentions, topicLabels }}
      now="2026-11-07T12:00:00.000Z"
      mode="sebutan"
      page={1}
      range="7"
      source=""
      query=""
      entitas="pesaing"
    />,
  );
  expect(screen.getByText("Tidak ada sebutan pesaing yang cocok dengan filter ini.")).toBeTruthy();
  expect(screen.queryByText(/Belum ada sebutan yang ditemukan pada rentang ini/)).toBeNull();
});
