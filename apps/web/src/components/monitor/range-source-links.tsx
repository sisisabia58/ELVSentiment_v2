import Link from "next/link";
import { projectHref } from "@/monitor/links";
import type { SourceId } from "@/monitor/sources";
import { SOURCE_NAME } from "@/monitor/sources";

export function RangeSourceLinks(props: {
  projectId: string | null;
  range: string;
  source: string;
  basePath: "/laporan" | "/banding";
  showGoogleNewsSourceFilter?: boolean;
}) {
  const ranges = ["7", "30", "90"];
  const sources: { id: SourceId | ""; label: string }[] = [
    { id: "", label: "Semua sumber" },
    { id: "x", label: "X (Twitter)" },
    { id: "threads", label: "Threads" },
    { id: "instagram", label: "Instagram" },
    { id: "tiktok", label: "TikTok" },
    { id: "youtube", label: SOURCE_NAME.youtube },
  ];
  if (props.showGoogleNewsSourceFilter) {
    sources.push({ id: "google_news", label: SOURCE_NAME.google_news });
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Rentang tanggal">
        {ranges.map((key) => (
          <Link
            key={key}
            href={projectHref(props.basePath, props.projectId, { rentang: key, sumber: props.source || undefined })}
            aria-current={props.range === key ? "true" : undefined}
            className={`inline-flex h-11 items-center rounded-lg px-3 text-sm ${props.range === key ? "bg-info-bg font-medium text-primary" : "text-muted-foreground"}`}
          >
            {key} hari
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Sumber">
        {sources.map((item) => (
          <Link
            key={item.label}
            href={projectHref(props.basePath, props.projectId, {
              rentang: props.range,
              sumber: item.id || undefined,
            })}
            aria-current={props.source === item.id ? "true" : undefined}
            className={`inline-flex h-11 items-center rounded-full border px-3 text-sm ${props.source === item.id ? "border-primary bg-info-bg font-medium text-primary" : "border-border"}`}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}