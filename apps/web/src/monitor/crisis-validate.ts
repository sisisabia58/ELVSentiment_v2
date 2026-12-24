import type { CrisisRule } from "../domain/crisis-status";

export function assertWaspadaNotStricterThanCrisis(waspada: CrisisRule, crisis: CrisisRule): string | null {
  if (waspada.type !== crisis.type) {
    return "Aturan Waspada dan Krisis harus memakai jenis hitungan yang sama.";
  }
  if (waspada.type === "negative_count" || waspada.type === "mention_count") {
    if (waspada.threshold > crisis.threshold) {
      return "Ambang Waspada tidak boleh lebih ketat daripada Krisis. Kurangi ambang Waspada atau naikkan ambang Krisis.";
    }
  }
  if (waspada.window_days !== crisis.window_days) {
    return "Aturan Waspada dan Krisis harus memakai rentang hari yang sama.";
  }
  return null;
}