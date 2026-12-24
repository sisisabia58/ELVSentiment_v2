import Link from "next/link";
import { formatNumber } from "@/monitor/format";
import type { TextMatchCounts } from "@/monitor/relevance";

export function TextMatchSummary(props: {
  counts: TextMatchCounts;
  links?: { candidates?: string; literal?: string; unknown?: string };
}) {
  const Count = (segment: { value: number; href?: string }) =>
    segment.href ? (
      <Link href={segment.href} className="font-medium text-primary underline-offset-2 hover:underline">
        {formatNumber(segment.value)}
      </Link>
    ) : (
      formatNumber(segment.value)
    );
  return (
    <>
      <p className="tabular-nums">
        Kandidat <Count value={props.counts.candidates} href={props.links?.candidates} /> · Cocok teks{" "}
        <Count value={props.counts.literal} href={props.links?.literal} /> · Belum pasti{" "}
        <Count value={props.counts.unknown} href={props.links?.unknown} />
      </p>
      <p className="mt-1 text-xs text-muted-foreground">Pencocokan teks, bukan verifikasi makna.</p>
    </>
  );
}