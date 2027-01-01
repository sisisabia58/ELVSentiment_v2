import { Suspense } from "react";
import { LogoutForm } from "@/components/logout-form";
import { ReportScreen } from "@/components/monitor/report-screen";
import { withClient } from "@/db/pg";
import { withCustomer } from "@/db/migrate";
import { lensDashboardCopy } from "@/monitor/policy";
import { buildReportExportData } from "@/report/report-export-data";
import { parseRangeKey } from "@/monitor/range";
import { pantauGoogleNewsSourceFilterVisible } from "@/monitor/load";
import { pantauWindowFromQuery } from "@/monitor/links";
import { requireWorkspace } from "@/monitor/session-page";

type Filters = { proyek?: string; rentang?: string; sumber?: string };

async function Body({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const pantauWindow = pantauWindowFromQuery(filters);
  const { customerId, now, workspace } = await requireWorkspace(filters.proyek);
  const showGoogleNewsSourceFilter = pantauGoogleNewsSourceFilterVisible(workspace.sources);
  if (!workspace.project) {
    return (
      <ReportScreen
        workspace={workspace}
        exportData={null}
        range="7"
        source=""
        crisisTopicsEmptyCopy={lensDashboardCopy(workspace.lens).topicsEmpty}
        showGoogleNewsSourceFilter={showGoogleNewsSourceFilter}
        logout={<LogoutForm />}
        pantauWindow={pantauWindow}
      />
    );
  }
  const exportData = await withClient((db) =>
    withCustomer(db, customerId, () =>
      buildReportExportData(db, customerId, workspace, { rentang: filters.rentang, sumber: filters.sumber }, now),
    ),
  );
  const range = parseRangeKey(filters.rentang);
  return (
    <ReportScreen
      workspace={workspace}
      exportData={exportData}
      range={range}
      source={filters.sumber ?? ""}
      crisisTopicsEmptyCopy={lensDashboardCopy(workspace.lens).topicsEmpty}
      showGoogleNewsSourceFilter={showGoogleNewsSourceFilter}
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