import { Suspense } from "react";
import Link from "next/link";
import { LogoutForm } from "@/components/logout-form";
import { EmptyState, PageHeader } from "@/components/monitor/bits";
import { LensSwitchField } from "@/components/monitor/lens-switch-field";
import { SettingsForm } from "@/components/monitor/settings-form";
import { Frame } from "@/components/monitor/shell";
import { sessionCustomerId } from "@/auth/request-session";
import { withClient } from "@/db/pg";
import { buildTopicCrisisViews } from "@/monitor/crisis-load";
import { defaultTopicRules } from "@/monitor/crisis-policy";
import { requireWorkspace } from "@/monitor/session-page";
import { CrisisRulesForm } from "@/components/monitor/crisis-rules-form";
import { loadProjectTopicCrisis } from "@/projects/crisis-handlers";

async function Body({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { workspace } = await requireWorkspace(id);
  const project = workspace.project?.id === id ? workspace.project : null;
  const customerId = await sessionCustomerId();
  const crisisInitial =
    project && customerId && defaultTopicRules()
      ? await withClient(async (db) => {
          const stored = await loadProjectTopicCrisis(db, customerId, project.id);
          return buildTopicCrisisViews({
            mentions: workspace.mentions,
            topicLabels: workspace.topicLabels,
            stored,
            windowEnd: new Date(),
          });
        })
      : [];
  return (
    <Frame active="/proyek" workspace={workspace} logout={<LogoutForm />}>
      {!project ? (
        <>
          <PageHeader title="Pengaturan proyek" subtitle="Proyek tidak ditemukan." />
          <div className="mt-6">
            <EmptyState
              title="Proyek tidak ditemukan."
              body="Proyek yang Anda cari tidak ada atau sudah dihapus."
              action={
                <Link href="/proyek" className="text-sm font-medium text-primary">
                  Kembali ke Proyek
                </Link>
              }
            />
          </div>
        </>
      ) : (
        <>
          <PageHeader title="Pengaturan proyek" subtitle={`Kata kunci, sumber, dan jadwal untuk ${project.name}.`} />
          <LensSwitchField projectId={project.id} lens={workspace.lens} />
          <SettingsForm
            projectId={project.id}
            brandName={project.name}
            keywords={workspace.keywords}
            keywordIntents={workspace.keywordIntents}
            keywordRoles={workspace.keywordRoles}
            sources={project.sources}
            schedule={project.schedule}
            credentials={workspace.credentials}
          />
          {project ? (
            <CrisisRulesForm
              projectId={project.id}
              topics={workspace.topicLabels}
              initial={crisisInitial.map((row) => ({
                topicId: row.topicId,
                waspadaRule: row.waspadaRule,
                crisisRule: row.crisisRule,
                manualStatus: row.manualStatus,
              }))}
            />
          ) : null}
        </>
      )}
    </Frame>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Body params={params} />
    </Suspense>
  );
}
