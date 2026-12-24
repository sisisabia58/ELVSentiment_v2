"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { comparisonEntityLabel, type ComparisonModel } from "@/monitor/competitor-comparison";
import { formatNumber } from "@/monitor/format";

const COLORS = ["var(--primary)", "var(--negatif)", "var(--warning)", "var(--info)", "var(--netral)"];

export function EntityTrendChart(props: { model: ComparisonModel }) {
  const data = props.model.dailyTrend.map((row) => {
    const point: Record<string, string | number> = { label: row.label };
    for (const entity of props.model.entities) {
      point[entity.id] = row.entities[entity.id]?.total ?? 0;
    }
    return point;
  });

  return (
    <div className="h-[280px] w-full min-w-0" role="img" aria-label="Grafik tren harian merek dan pesaing">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const label = String(payload[0]?.payload?.label ?? "");
              return (
                <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-float">
                  <p className="font-medium">{label}</p>
                  {props.model.entities.map((entity, index) => (
                    <p key={entity.id}>
                      {comparisonEntityLabel(entity)}: {formatNumber(Number(payload[0]?.payload?.[entity.id] ?? 0))}
                    </p>
                  ))}
                </div>
              );
            }}
          />
          {props.model.entities.map((entity, index) => (
            <Line
              key={entity.id}
              type="monotone"
              dataKey={entity.id}
              name={comparisonEntityLabel(entity)}
              stroke={COLORS[index % COLORS.length]}
              strokeWidth={2}
              dot={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}