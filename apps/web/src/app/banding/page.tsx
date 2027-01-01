import { Suspense } from "react";
import { LogoutForm } from "@/components/logout-form";
import { ComparisonScreen } from "@/components/monitor/comparison-screen";
import { buildComparisonModel } from "@/monitor/competitor-comparison";
import { resolveComparisonFocusKeyword } from "@/monitor/entity-attribution";
import { parseRangeKey } from "@/monitor/range";
import { pantauWindowFromQuery } from "@/monitor/links";
import { requireWorkspace } from "@/monitor/session-page";

type Filters = { proyek?: string; rentang?: string; sumber?: string; kata_kunci?: string };

async function Body({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const pantauWindow = pantauWindowFromQuery(filters);
  const { now, workspace } = await requireWorkspace(filters.proyek);
  const range = parseRangeKey(filters.rentang);
  const source = filters.sumber ?? "";
  const focusKeyword = resolveComparisonFocusKeyword(filters.kata_kunci, workspace.keywordRoles);
  const topicLabelById = Object.fromEntries(workspace.topicLabels.map((topic) => [topic.id, topic.label]));
  const model =
    workspace.project && workspace.mentions.length >= 0
      ? buildComparisonModel({
          mentions: workspace.mentions,
          range,
          source,
          now,
          variantRoles: workspace.keywordRoles,
          brandName: workspace.project.name,
          topicLabelById,
          focusKeyword: focusKeyword || undefined,
        })
      : null;

  return (
    <ComparisonScreen
      workspace={workspace}
      model={model}
      range={range}
      source={source}
      focusKeyword={focusKeyword}
      brandName={workspace.project?.name ?? ""}
      logout={<LogoutForm />}
      pantauWindow={pantauWindow}
    />
  );
}

export default function Page({ searchParams }: { searchParams: Promise<Filters> }) {
  return (
    <Suspense fallback={null}>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}