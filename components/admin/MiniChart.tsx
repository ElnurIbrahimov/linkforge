"use client";

import { useId } from "react";
import { AreaChart, Area, ResponsiveContainer, Tooltip, XAxis } from "recharts";

interface Props {
  data: number[];
  color: string;
  height?: number;
  showTooltip?: boolean;
}

export function MiniChart({ data, color, height = 50, showTooltip = false }: Props) {
  if (data.length === 0) return null;

  const chartData = data.map((value, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (data.length - 1 - index));
    return {
      name: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      value,
    };
  });

  const reactId = useId();
  const gradientId = `gradient-${reactId}-${color.replace("#", "")}`;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={chartData} margin={{ top: 2, right: 2, bottom: 0, left: 2 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.25} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {showTooltip && (
          <>
            <XAxis dataKey="name" hide />
            <Tooltip
              contentStyle={{
                background: "var(--bg2)",
                border: "1px solid var(--border)",
                borderRadius: "8px",
                fontSize: "12px",
                color: "var(--text)",
              }}
              itemStyle={{ color }}
              labelStyle={{ color: "var(--text3)", fontSize: "11px" }}
            />
          </>
        )}
        <Area
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2.5}
          fill={`url(#${gradientId})`}
          dot={false}
          activeDot={showTooltip ? { r: 4, fill: color, strokeWidth: 0 } : false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
