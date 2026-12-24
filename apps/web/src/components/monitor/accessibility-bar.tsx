"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";

const STORAGE_KEY = "elv-a11y-prefs";

type A11yPrefs = { textSize: "default" | "large"; highContrast: boolean };

function readPrefs(): A11yPrefs {
  if (typeof window === "undefined") return { textSize: "default", highContrast: false };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { textSize: "default", highContrast: false };
    const parsed = JSON.parse(raw) as Partial<A11yPrefs>;
    return {
      textSize: parsed.textSize === "large" ? "large" : "default",
      highContrast: parsed.highContrast === true,
    };
  } catch {
    return { textSize: "default", highContrast: false };
  }
}

function applyPrefs(prefs: A11yPrefs): void {
  const root = document.documentElement;
  root.classList.toggle("a11y-text-large", prefs.textSize === "large");
  root.classList.toggle("a11y-high-contrast", prefs.highContrast);
}

export function LensAccessibilityBar() {
  const [prefs, setPrefs] = useState<A11yPrefs>(() => readPrefs());

  useEffect(() => {
    applyPrefs(prefs);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  }, [prefs]);

  return (
    <div className="border-b border-border bg-surface px-4 py-2" aria-label="Pengaturan aksesibilitas" role="region">
      <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Aksesibilitas</span>
        <button
          type="button"
          className={cn(
            "min-h-11 min-w-11 rounded-lg border px-3 text-sm",
            prefs.textSize === "default" ? "border-primary bg-info-bg text-primary" : "border-border",
          )}
          onClick={() => setPrefs((current) => ({ ...current, textSize: "default" }))}
        >
          Ukuran teks
        </button>
        <button
          type="button"
          className={cn(
            "min-h-11 min-w-11 rounded-lg border px-3 text-sm",
            prefs.textSize === "large" ? "border-primary bg-info-bg text-primary" : "border-border",
          )}
          onClick={() => setPrefs((current) => ({ ...current, textSize: "large" }))}
          aria-pressed={prefs.textSize === "large"}
        >
          Besar
        </button>
        <button
          type="button"
          className={cn(
            "min-h-11 min-w-11 rounded-lg border px-3 text-sm",
            prefs.highContrast ? "border-primary bg-info-bg text-primary" : "border-border",
          )}
          onClick={() => setPrefs((current) => ({ ...current, highContrast: !current.highContrast }))}
          aria-pressed={prefs.highContrast}
        >
          Kontras tinggi
        </button>
      </div>
    </div>
  );
}