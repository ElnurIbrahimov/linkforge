"use client";

import { MiniChart } from "@/components/admin/MiniChart";

interface Props {
  viewCount: number;
  clickCount: number;
  uniqueVisitors: number;
  dailyData: number[];
  topCountries: { name: string; count: number; pct: number }[];
  devices: { desktop: number; mobile: number; tablet: number };
  clicksByLink: { id: string; title: string; icon: string; clicks: number }[];
  topReferrers: [string, number][];
}

export function AnalyticsDashboard({
  viewCount,
  clickCount,
  uniqueVisitors,
  dailyData,
  topCountries,
  devices,
  clicksByLink,
  topReferrers,
}: Props) {
  const totalDevices = devices.desktop + devices.mobile + devices.tablet || 1;
  const topCountry = topCountries[0] ?? null;
  const topReferrer = topReferrers[0] ?? null;
  const topLink = clicksByLink[0] ?? null;

  if (viewCount === 0 && clickCount === 0) {
    return (
      <>
        <h1 className="mb-1 text-2xl font-bold tracking-tight">Analytics</h1>
        <p className="mb-6 text-[13px]" style={{ color: "var(--text3)" }}>
          Understand your audience and optimize your links
        </p>
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-20 text-center" style={{ borderColor: "var(--border)" }}>
          <div className="mb-3 text-4xl">📊</div>
          <h3 className="mb-1 text-lg font-bold">No analytics data yet</h3>
          <p className="text-sm" style={{ color: "var(--text3)" }}>
            Data will appear here once visitors start viewing your page
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="mb-1 text-2xl font-bold tracking-tight">Analytics</h1>
      <p className="mb-6 text-[13px]" style={{ color: "var(--text3)" }}>
        Understand your audience and optimize your links
      </p>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Page Views" value={viewCount.toLocaleString()} />
        <StatCard label="Link Clicks" value={clickCount.toLocaleString()} />
        <StatCard label="Unique Visitors" value={uniqueVisitors.toLocaleString()} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-3">
        <InsightCard
          label="Top Country"
          value={topCountry ? topCountry.name : "No location data"}
          detail={topCountry ? `${topCountry.pct}% of your recent page views.` : "Country summaries appear once geo headers are available."}
        />
        <InsightCard
          label="Best Referrer"
          value={topReferrer ? topReferrer[0] : "Direct / unknown"}
          detail={topReferrer ? `${topReferrer[1]} recent visits.` : "Referrer insights appear after external traffic starts arriving."}
        />
        <InsightCard
          label="Most Clicked Link"
          value={topLink ? `${topLink.icon} ${topLink.title}` : "No click leader yet"}
          detail={topLink ? `${topLink.clicks.toLocaleString()} clicks across the current analytics window.` : "Link performance appears after visitors start clicking."}
        />
      </div>

      {/* Traffic chart */}
      <div className="group relative mb-4 overflow-hidden rounded-2xl border p-5 transition-all hover:border-[var(--accent)]/40" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <div className="absolute right-0 top-0 h-28 w-28 bg-[var(--accent)]/5 blur-[60px]" />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold">Traffic (Last 14 Days)</h3>
            <p className="mt-1 text-[11px]" style={{ color: "var(--text3)" }}>
              Daily page view momentum across the current chart window.
            </p>
          </div>
          <div className="rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em]" style={{ background: "var(--accent)", color: "white" }}>
            Live
          </div>
        </div>
        <MiniChart data={dailyData} color="#a78bfa" height={70} showTooltip />
      </div>

      {/* Grid: Countries + Devices */}
      <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-[1.5fr_1fr]">
        <div className="rounded-2xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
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

        <div className="rounded-2xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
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
      <div className="mb-4 rounded-2xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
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
      <div className="rounded-2xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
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

function InsightCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border p-[18px]" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
      <div className="absolute -right-6 -top-6 h-16 w-16 rounded-full bg-[var(--accent)]/10 blur-2xl" />
      <div className="text-[11px] uppercase tracking-[0.8px]" style={{ color: "var(--text3)" }}>
        {label}
      </div>
      <div className="mt-1 text-[20px] font-bold tracking-tight">{value}</div>
      <div className="mt-2 text-[12px] leading-relaxed" style={{ color: "var(--text3)" }}>
        {detail}
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border p-[18px] transition-all hover:border-[var(--accent)]/35" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
      <div className="absolute -right-5 -top-5 h-16 w-16 rounded-full bg-[var(--accent)]/10 blur-2xl" />
      <div className="text-[11px] uppercase tracking-[0.8px]" style={{ color: "var(--text3)" }}>
        {label}
      </div>
      <div className="mt-1 text-[26px] font-bold tracking-tight">{value}</div>
    </div>
  );
}
