export type ProjectLens = "customer_voice" | "brand_media";

const VALID_LENS: readonly ProjectLens[] = ["customer_voice", "brand_media"];

export function parseProjectLens(raw: unknown): ProjectLens {
  if (typeof raw === "string" && (VALID_LENS as readonly string[]).includes(raw)) {
    return raw as ProjectLens;
  }
  return "customer_voice";
}

export function lensLabel(lens: ProjectLens): string {
  return lens === "brand_media" ? "Merek & Media" : "Suara Pelanggan";
}