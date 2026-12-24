"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { markNarrativeReviewedAction, saveNarrativeEditAction } from "@/app/dasbor/narrative-actions";
import { buttonVariants } from "@/components/ui/button";
import { Panel } from "./bits";

type NarrativePayload = {
  status: "pending" | "running" | "done" | "failed";
  failureCode?: string | null;
  displayBody?: string | null;
  reviewedAt?: string | null;
};

const FAILURE_COPY =
  "Narasi belum tersedia. Grafik ringkasan tetap menampilkan data terkumpul.";

export function PantauNarrativePanel(props: { projectId: string; range: string; source: string; enabled: boolean }) {
  const [payload, setPayload] = useState<NarrativePayload | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchState = useCallback(async () => {
    if (!props.enabled) return;
    const params = new URLSearchParams({ proyek: props.projectId, rentang: props.range });
    if (props.source) params.set("sumber", props.source);
    const response = await fetch(`/api/dasbor/narrative?${params.toString()}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!response.ok) {
      setPayload(null);
      return;
    }
    const body = (await response.json()) as NarrativePayload;
    setPayload(body);
    if (typeof body.displayBody === "string") setDraft(body.displayBody);
  }, [props.enabled, props.projectId, props.range, props.source]);

  const fetchRef = useRef(fetchState);
  fetchRef.current = fetchState;

  useEffect(() => {
    if (!props.enabled) {
      setPayload(null);
      return;
    }
    void fetchRef.current();
  }, [props.enabled, props.projectId, props.range, props.source]);

  useEffect(() => {
    if (!props.enabled || !payload) return;
    if (payload.status !== "pending" && payload.status !== "running") return;
    const timer = window.setInterval(() => {
      void fetchRef.current();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [props.enabled, payload?.status]);

  if (!props.enabled) return null;

  const body = payload?.displayBody?.trim() ?? "";
  const showBadge = Boolean(body) && !payload?.reviewedAt && payload?.status === "done";
  const loading = payload?.status === "pending" || payload?.status === "running";

  async function onSave() {
    setSaving(true);
    setError(null);
    const result = await saveNarrativeEditAction({
      projectId: props.projectId,
      range: props.range,
      source: props.source || "all",
      body: draft,
    });
    setSaving(false);
    if (!result.ok) {
      setError("Perubahan belum tersimpan. Coba lagi.");
      return;
    }
    await fetchState();
  }

  async function onMarkReviewed() {
    setSaving(true);
    const result = await markNarrativeReviewedAction({
      projectId: props.projectId,
      range: props.range,
      source: props.source || "all",
    });
    setSaving(false);
    if (!result.ok) return;
    await fetchState();
  }

  return (
    <section aria-label="Wawasan narasi">
    <Panel className="gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Wawasan narasi</h2>
        {showBadge ? (
          <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">Belum ditinjau</span>
        ) : null}
      </div>
      {payload?.status === "failed" ? (
        <p className="text-sm text-muted-foreground">{FAILURE_COPY}</p>
      ) : loading ? (
        <p className="text-sm text-muted-foreground">Menyiapkan narasi dari angka terkumpul…</p>
      ) : body ? (
        <>
          <label className="grid gap-2 text-sm">
            <span className="sr-only">Narasi ringkasan</span>
            <textarea
              className="min-h-[120px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={saving}
            />
          </label>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonVariants()} disabled={saving || !draft.trim()} onClick={() => void onSave()}>
              Simpan
            </button>
            <button
              type="button"
              className={buttonVariants({ variant: "outline" })}
              disabled={saving || !body}
              onClick={() => void onMarkReviewed()}
            >
              Tandai sudah ditinjau
            </button>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada narasi untuk jendela ini.</p>
      )}
    </Panel>
    </section>
  );
}