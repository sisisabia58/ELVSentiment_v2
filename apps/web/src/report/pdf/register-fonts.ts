import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Font } from "@react-pdf/renderer";

/** Unicode-capable body font (Helvetica WinAnsi cannot render ≥). */
export const PDF_TEXT_FONT = "PantauPdfSans";

let registered = false;

function geistRegularPath(): string {
  const bundled = path.join(path.dirname(fileURLToPath(import.meta.url)), "assets/Geist-Regular.ttf");
  if (existsSync(bundled)) return bundled;
  const fromNext = path.join(
    process.cwd(),
    "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf",
  );
  if (existsSync(fromNext)) return fromNext;
  throw new Error("Geist Regular TTF not found for Pantau PDF export");
}

export function registerPdfFonts(): void {
  if (registered) return;
  Font.register({ family: PDF_TEXT_FONT, src: geistRegularPath() });
  registered = true;
}