"use client";

import { useState } from "react";
import { lensLabel, type ProjectLens } from "@/domain/lens";
import { setProjectLensAction } from "@/app/proyek/actions";
import { Panel } from "./bits";

const LENS_OPTIONS: ProjectLens[] = ["customer_voice", "brand_media"];

export function LensSwitchField(props: { projectId: string; lens: ProjectLens }) {
  const [lens, setLens] = useState(props.lens);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <Panel
      title="Tampilan dasbor"
      subtitle="Pilih lensa analisis. Sebutan, penilaian, dan koreksi Anda tetap sama."
    >
      <fieldset className="space-y-2">
        <legend className="sr-only">Lensa proyek</legend>
        {LENS_OPTIONS.map((option) => (
          <label key={option} className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="radio"
              name="project-lens"
              checked={lens === option}
              disabled={pending}
              onChange={() => {
                setPending(true);
                setError(null);
                setMessage(null);
                void setProjectLensAction({ projectId: props.projectId, lens: option }).then((result) => {
                  setPending(false);
                  if (result.ok) {
                    setLens(option);
                    setMessage("Lensa diperbarui.");
                  } else {
                    setError(result.error);
                  }
                });
              }}
            />
            {lensLabel(option)}
          </label>
        ))}
      </fieldset>
      <p className="mt-2 text-xs text-muted-foreground">
        Mengganti lensa hanya mengubah label dan topik di Ringkasan. Data sebutan dan koreksi tidak dihapus.
      </p>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {message ? <p className="mt-2 text-sm">{message}</p> : null}
    </Panel>
  );
}