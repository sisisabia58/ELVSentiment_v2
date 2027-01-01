import Link from "next/link";
import { crisisLevelLabel } from "@/domain/crisis-status";
import type { TopicCrisisView } from "@/monitor/crisis-load";
import { formatNumber } from "@/monitor/format";
import { projectHref } from "@/monitor/links";
import { Panel } from "./bits";

const LEVEL_CLASS: Record<TopicCrisisView["level"], string> = {
  crisis: "bg-negatif-bg text-negatif",
  waspada: "bg-warning-bg text-warning",
  normal: "bg-surface-subtle text-foreground",
};

export function CrisisStatusPanel(props: {
  projectId: string | null;
  topicsEmpty: boolean;
  topicsEmptyCopy: string;
  rows: TopicCrisisView[];
  range: string;
  source?: string;
}) {
  if (props.topicsEmpty) {
    return (
      <Panel title="Status isu per topik" subtitle="Krisis, Waspada, dan Normal berdasarkan aturan yang Anda tetapkan.">
        <p className="text-sm text-muted-foreground">{props.topicsEmptyCopy}</p>
      </Panel>
    );
  }

  return (
    <Panel title="Status isu per topik" subtitle="Dinilai dari sebutan termasuk; bukan keputusan AI.">
      <ul className="divide-y divide-border">
        {props.rows.map((row) => (
          <li key={row.topicId} className="py-3 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-foreground">{row.topicLabel}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${LEVEL_CLASS[row.level]}`}>
                {crisisLevelLabel(row.level)}
              </span>
            </div>
            {row.ruleFired ? (
              <p className="mt-1 text-xs text-muted-foreground">{row.ruleSummary}</p>
            ) : row.manualStatus ? (
              <p className="mt-1 text-xs text-muted-foreground">Override manual oleh pemilik</p>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">{row.ruleSummary}</p>
            )}
            {row.evidenceIds.length > 0 ? (
              <div className="mt-2">
                <p className="text-xs text-muted-foreground">
                  {formatNumber(row.evidenceIds.length)} sebutan bukti
                  {row.evidenceIds.length > 50 ? " (menampilkan 50 terbaru)" : ""}
                </p>
                <Link
                  className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary"
                  href={projectHref("/sebutan", props.projectId, {
                    topik: row.topicLabel,
                    bukti_krisis: "1",
                    ...(row.waspadaRule.type === "negative_count" ? { sentimen: "negative" } : {}),
                    ...(row.level === "waspada" || row.level === "crisis" ? { status_isu: row.level } : {}),
                    rentang: props.range,
                    sumber: props.source,
                  })}
                >
                  Lihat bukti di Sebutan
                </Link>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </Panel>
  );
}