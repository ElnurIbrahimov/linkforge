"use client";

import { useState } from "react";
import type { AnalyticsEvent } from "@/lib/types";
import { MiniChart } from "@/components/admin/MiniChart";

interface Props {
  events: AnalyticsEvent[];
  prevEvents: { event_type: string }[];
  links: { id: string; title: string; icon: string }[];
}

export function DashboardContent({ events, prevEvents, links }: Props) {
  const [range, setRange] = useState<14 | 30>(14);

  const rangeDate = new Date();
  rangeDate.setDate(rangeDate.getDate() - range);
  const rangeIso = rangeDate.toISOString();
  const rangedEvents = events.filter(e => e.created_at >= rangeIso);

  const views = rangedEvents.filter((e) => e.event_type === "page_view");
  const clicks = rangedEvents.filter((e) => e.event_type === "link_click");
  const prevViews = prevEvents.filter((e) => e.event_type === "page_view").length;
  const prevClicks = prevEvents.filter((e) => e.event_type === "link_click").length;

  const ctr = views.length > 0 ? ((clicks.length / views.length) * 100).toFixed(1) : "0";
  const prevCtr = prevViews > 0 ? (prevClicks / prevViews) * 100 : 0;

  const viewChange = prevViews > 0 ? (((views.length - prevViews) / prevViews) * 100).toFixed(0) : null;
  const clickChange = prevClicks > 0 ? (((clicks.length - prevClicks) / prevClicks) * 100).toFixed(0) : null;
  const ctrChange = prevCtr > 0 ? (parseFloat(ctr) - prevCtr).toFixed(1) : null;

  // Daily data for chart
  const dailyData: number[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dayStr = date.toISOString().split("T")[0];
    const count = views.filter((e) => e.created_at.startsWith(dayStr)).length;
    dailyData.push(count);
  }

  // Top links by clicks
  const linkClicks = new Map<string, number>();
  clicks.forEach((e) => {
    if (e.link_id) {
      linkClicks.set(e.link_id, (linkClicks.get(e.link_id) || 0) + 1);
    }
  });
  const topLinks = links
    .map((l) => ({ ...l, clicks: linkClicks.get(l.id) || 0 }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 5);

  return (
    <>
      <h1 className="mb-1 text-2xl font-bold tracking-tight">Dashboard</h1>
      <p className="mb-6 text-[13px]" style={{ color: "var(--text3)" }}>
        Your link page performance overview
      </p>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Total Views"
          value={views.length.toLocaleString()}
          change={viewChange}
        />
        <StatCard
          label="Total Clicks"
          value={clicks.length.toLocaleString()}
          change={clickChange}
        />
        <StatCard label="Click Rate" value={`${ctr}%`} change={ctrChange} suffix="%" />
      </div>

      {/* Chart */}
      <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <div className="mb-3.5 flex items-center justify-between">
          <h3 className="text-[15px] font-semibold">Views (Last {range} Days)</h3>
          <div className="flex gap-1">
            <button
              onClick={() => setRange(14)}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors"
              style={{
                background: range === 14 ? "var(--accent)" : "var(--bg3)",
                color: range === 14 ? "#fff" : "var(--text3)",
              }}
            >
              14d
            </button>
            <button
              onClick={() => setRange(30)}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors"
              style={{
                background: range === 30 ? "var(--accent)" : "var(--bg3)",
                color: range === 30 ? "#fff" : "var(--text3)",
              }}
            >
              30d
            </button>
          </div>
        </div>
        <MiniChart data={dailyData} color="#a78bfa" height={60} showTooltip />
      </div>

      {/* Top Links */}
      <div className="rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Top Performing Links</h3>
        {topLinks.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text3)" }}>No click data yet</p>
        ) : (
          topLinks.map((link) => (
            <div
              key={link.id}
              className="flex items-center justify-between border-b py-2.5 last:border-0"
              style={{ borderColor: "var(--border)" }}
            >
              <span className="flex items-center gap-2">
                <span>{link.icon}</span>
                <span className="text-[13px] font-medium">{link.title}</span>
              </span>
              <span className="text-[13px] font-semibold" style={{ color: "var(--accent)" }}>
                {link.clicks.toLocaleString()} clicks
              </span>
            </div>
          ))
        )}
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  change,
  suffix,
}: {
  label: string;
  value: string;
  change: string | null;
  suffix?: string;
}) {
  const isPositive = change !== null && parseFloat(change) >= 0;
  return (
    <div className="rounded-xl border p-[18px]" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
      <div className="text-[11px] uppercase tracking-[0.8px]" style={{ color: "var(--text3)" }}>
        {label}
      </div>
      <div className="mt-1 text-[26px] font-bold tracking-tight">{value}</div>
      {change !== null && (
        <div className="text-[11px] font-medium" style={{ color: isPositive ? "var(--green)" : "var(--red)" }}>
          {isPositive ? "↑" : "↓"} {Math.abs(parseFloat(change))}
          {suffix || "%"} from last month
        </div>
      )}
    </div>
  );
}
