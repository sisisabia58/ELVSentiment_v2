export type TrendPoint = {
  date: string;
  total: number | null;
  score: number | null;
};

export type SentimentTotals = {
  positif: number;
  netral: number;
  negatif: number;
  total: number;
};

export type ComparisonBar = { label: string; percent: number };

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function trendLineSvg(
  points: readonly TrendPoint[],
  options: { width: number; height: number; reducedMotion?: boolean },
): string {
  const { width, height } = options;
  const pad = 24;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  if (points.length === 0 || points.every((point) => point.total === null || point.total === 0)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#6b665d" font-size="12">Tidak ada data</text>
    </svg>`;
  }
  const values = points.map((point) => point.total ?? 0);
  const max = Math.max(1, ...values);
  const step = points.length > 1 ? innerW / (points.length - 1) : 0;
  const coords = points.map((point, index) => {
    const x = pad + index * step;
    const y = pad + innerH - ((point.total ?? 0) / max) * innerH;
    return `${x},${y}`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect x="0" y="0" width="${width}" height="${height}" fill="#fffdf8"/>
    <polyline fill="none" stroke="#1d4ed8" stroke-width="2" points="${coords.join(" ")}"/>
  </svg>`;
}

export function sentimentStackSvg(
  totals: SentimentTotals,
  options: { width: number; height: number },
): string {
  const { width, height } = options;
  const barH = 28;
  const y = height / 2 - barH / 2;
  const total = Math.max(1, totals.total);
  const segments = [
    { key: "positif", value: totals.positif, fill: "#15803d" },
    { key: "netral", value: totals.netral, fill: "#6b665d" },
    { key: "negatif", value: totals.negatif, fill: "#b91c1c" },
  ];
  if (totals.total === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#6b665d" font-size="12">Tidak ada data</text>
    </svg>`;
  }
  let x = 16;
  const innerW = width - 32;
  const parts: string[] = [];
  for (const segment of segments) {
    const w = (segment.value / total) * innerW;
    if (w <= 0) continue;
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${barH}" fill="${segment.fill}" rx="4"/>`);
    x += w;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect x="0" y="0" width="${width}" height="${height}" fill="#fffdf8"/>
    ${parts.join("")}
  </svg>`;
}

export function comparisonBarsSvg(rows: readonly ComparisonBar[], options: { width: number; height: number }): string {
  const { width, height } = options;
  if (rows.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#6b665d" font-size="12">Tidak ada data</text>
    </svg>`;
  }
  const rowH = 32;
  const pad = 16;
  const maxPercent = Math.max(1, ...rows.map((row) => row.percent));
  const bars = rows
    .map((row, index) => {
      const y = pad + index * rowH;
      const barW = (row.percent / maxPercent) * (width - 120);
      return `<text x="${pad}" y="${y + 18}" fill="#17181c" font-size="11">${escapeXml(row.label)}</text>
        <rect x="100" y="${y + 4}" width="${barW}" height="20" fill="#1d4ed8" rx="4"/>
        <text x="${100 + barW + 6}" y="${y + 18}" fill="#6b665d" font-size="10">${row.percent}%</text>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect x="0" y="0" width="${width}" height="${height}" fill="#fffdf8"/>
    ${bars}
  </svg>`;
}