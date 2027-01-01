import { StyleSheet } from "@react-pdf/renderer";
import { PDF_TEXT_FONT } from "./register-fonts";

/** ELV warm paper palette — no MediaPulse marketing hex. */
export const elvColors = {
  background: "#f6f2ea",
  surface: "#fffdf8",
  foreground: "#17181c",
  muted: "#6b665d",
  primary: "#1d4ed8",
  positif: "#15803d",
  negatif: "#b91c1c",
  warning: "#b45309",
};

export const pdfStyles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: PDF_TEXT_FONT,
    backgroundColor: elvColors.surface,
    color: elvColors.foreground,
  },
  coverTitle: { fontSize: 22, marginBottom: 8, color: elvColors.primary },
  coverMeta: { fontSize: 11, color: elvColors.muted, marginBottom: 4 },
  sectionTitle: { fontSize: 16, marginBottom: 12, color: elvColors.primary },
  body: { fontSize: 10, lineHeight: 1.45, marginBottom: 6 },
  footnote: { fontSize: 8, color: elvColors.muted, marginTop: 8 },
  badgeUnreviewed: {
    fontSize: 9,
    color: elvColors.warning,
    borderWidth: 1,
    borderColor: elvColors.warning,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: "flex-start",
    marginBottom: 8,
  },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#e8e2d8", paddingVertical: 4 },
  tableCell: { flex: 1 },
  tocItem: { fontSize: 10, marginBottom: 4 },
});