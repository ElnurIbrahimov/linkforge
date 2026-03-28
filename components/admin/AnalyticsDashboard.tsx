"use client";

import type { AnalyticsEvent } from "@/lib/types";
import { MiniChart } from "@/components/admin/MiniChart";

interface Props {
  events: AnalyticsEvent[];
  links: { id: string; title: string; icon: string }[];
}

export function AnalyticsDashboard({ events, links }: Props) {
  const views = events.filter((e) => e.event_type === "page_view");
  const clicks = events.filter((e) => e.event_type === "link_click");

  // Unique visitors (approximate by counting unique days+device combos)
  const uniqueVisitors = new Set(
    views.map((e) => `${e.created_at.split("T")[0]}-${e.device_type}-${e.browser}`)
  ).size;

  // Daily chart (14 days)
  const dailyData: number[] = [];
  for (let i = 13; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dayStr = date.toISOString().split("T")[0];
    dailyData.push(views.filter((e) => e.created_at.startsWith(dayStr)).length);
  }

  // Top countries
  const countryCounts = new Map<string, number>();
  views.forEach((e) => {
    if (e.country) {
      countryCounts.set(e.country, (countryCounts.get(e.country) || 0) + 1);
    }
  });
  const topCountries = [...countryCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({
      name,
      count,
      pct: views.length > 0 ? Math.round((count / views.length) * 100) : 0,
    }));

  // Devices
  const devices = { desktop: 0, mobile: 0, tablet: 0 };
  views.forEach((e) => {
    const d = e.device_type as keyof typeof devices;
    if (d in devices) devices[d]++;
  });
  const totalDevices = devices.desktop + devices.mobile + devices.tablet || 1;

  // Per-link clicks
  const linkClicks = new Map<string, number>();
  clicks.forEach((e) => {
    if (e.link_id) linkClicks.set(e.link_id, (linkClicks.get(e.link_id) || 0) + 1);
  });
  const clicksByLink = links
    .map((l) => ({ ...l, clicks: linkClicks.get(l.id) || 0 }))
    .sort((a, b) => b.clicks - a.clicks);

  // Referrers
  const referrerCounts = new Map<string, number>();
  views.forEach((e) => {
    if (e.referrer) {
      try {
        const host = new URL(e.referrer).hostname;
        referrerCounts.set(host, (referrerCounts.get(host) || 0) + 1);
      } catch {
        referrerCounts.set(e.referrer, (referrerCounts.get(e.referrer) || 0) + 1);
      }
    }
  });
  const topReferrers = [...referrerCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <>
      <h1 className="mb-1 text-2xl font-bold tracking-tight">Analytics</h1>
      <p className="mb-6 text-[13px]" style={{ color: "var(--text3)" }}>
        Understand your audience and optimize your links
      </p>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Page Views" value={views.length.toLocaleString()} />
        <StatCard label="Link Clicks" value={clicks.length.toLocaleString()} />
        <StatCard label="Unique Visitors" value={uniqueVisitors.toLocaleString()} />
      </div>

      {/* Traffic chart */}
      <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Traffic (Last 14 Days)</h3>
        <MiniChart data={dailyData} color="#a78bfa" height={70} showTooltip />
      </div>

      {/* Grid: Countries + Devices */}
      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-[1.5fr_1fr]">
        <div className="rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
          <h3 className="mb-3.5 text-[15px] font-semibold">Top Countries</h3>
          {topCountries.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text3)" }}>No data yet</p>
          ) : (
            topCountries.map((c) => (
              <div
                key={c.name}
                className="flex items-center gap-2.5 border-b py-2 last:border-0"
                style={{ borderColor: "var(--border)" }}
              >
                <span className="min-w-0 flex-1 text-[13px]">{c.name}</span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full" style={{ background: "var(--bg)" }}>
                  <div className="h-full rounded-full" style={{ width: `${c.pct}%`, background: "var(--accent)" }} />
                </div>
                <span className="w-8 text-right text-xs" style={{ color: "var(--text3)" }}>
                  {c.pct}%
                </span>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
          <h3 className="mb-3.5 text-[15px] font-semibold">Devices</h3>
          {(["desktop", "mobile", "tablet"] as const).map((device) => (
            <div key={device} className="mb-2.5 flex items-center gap-2.5">
              <span className="w-[60px] text-xs capitalize" style={{ color: "var(--text2)" }}>
                {device}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded" style={{ background: "var(--bg)" }}>
                <div
                  className="h-full rounded transition-all"
                  style={{
                    width: `${Math.round((devices[device] / totalDevices) * 100)}%`,
                    background: device === "mobile" ? "var(--accent)" : device === "desktop" ? "#ec4899" : "#fbbf24",
                    transition: "width 0.8s ease-out",
                  }}
                />
              </div>
              <span className="w-8 text-right text-xs" style={{ color: "var(--text3)" }}>
                {Math.round((devices[device] / totalDevices) * 100)}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Click details per link */}
      <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Clicks Per Link</h3>
        {clicksByLink.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text3)" }}>No click data yet</p>
        ) : (
          clicksByLink.map((link) => (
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
                {link.clicks.toLocaleString()}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Top Referrers */}
      <div className="rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Top Referrers</h3>
        {topReferrers.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text3)" }}>No referrer data yet</p>
        ) : (
          topReferrers.map(([host, count]) => (
            <div
              key={host}
              className="flex items-center justify-between border-b py-2 last:border-0"
              style={{ borderColor: "var(--border)" }}
            >
              <span className="text-[13px]">{host}</span>
              <span className="text-xs" style={{ color: "var(--text3)" }}>
                {count} visits
              </span>
            </div>
          ))
        )}
      </div>
    </>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border p-[18px]" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
      <div className="text-[11px] uppercase tracking-[0.8px]" style={{ color: "var(--text3)" }}>
        {label}
      </div>
      <div className="mt-1 text-[26px] font-bold tracking-tight">{value}</div>
    </div>
  );
}
