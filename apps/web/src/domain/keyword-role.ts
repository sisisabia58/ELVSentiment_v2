export type KeywordRole = "brand" | "product" | "spokesperson" | "competitor";

const VALID_ROLES: readonly KeywordRole[] = ["brand", "product", "spokesperson", "competitor"];

export const BRAND_MONITORING_ROLES: readonly KeywordRole[] = ["brand", "product", "spokesperson"];

export function parseKeywordRole(raw: unknown): KeywordRole {
  if (typeof raw === "string" && (VALID_ROLES as readonly string[]).includes(raw)) {
    return raw as KeywordRole;
  }
  return "brand";
}

export function roleLabel(role: KeywordRole): string {
  switch (role) {
    case "brand":
      return "Merek";
    case "product":
      return "Produk";
    case "spokesperson":
      return "Juru bicara";
    case "competitor":
      return "Pesaing";
  }
}

export function isCompetitorOnly(roles: readonly KeywordRole[]): boolean {
  return roles.length > 0 && roles.every((role) => role === "competitor");
}