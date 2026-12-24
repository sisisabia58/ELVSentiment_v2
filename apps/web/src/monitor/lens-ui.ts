export function lensUiEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = env.LENS_UI_SHELL_ENABLED;
  if (raw === undefined || raw.trim() === "") return true;
  return raw === "1" || raw.toLowerCase() === "true";
}

export function pdfExportEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = env.PDF_EXPORT_ENABLED;
  if (raw === undefined || raw.trim() === "") return true;
  return raw === "1" || raw.toLowerCase() === "true";
}