"use client";

import { MiniChart } from "@/components/admin/MiniChart";
import { OnboardingChecklist } from "@/components/admin/OnboardingChecklist";

interface Props {
  viewCount: number;
  clickCount: number;
  ctr: string;
  viewChange: string | null;
  clickChange: string | null;
  ctrChange: string | null;
  dailyData: number[];
  topLinks: { id: string; title: string; icon: string; clicks: number }[];
  onboarding: {
    linkCount: number;
    socialCount: number;
    hasSeo: boolean;
    hasCustomAppearance: boolean;
  };
}

export function DashboardContent({
  viewCount,
  clickCount,
  ctr,
  viewChange,
  clickChange,
  ctrChange,
  dailyData,
  topLinks,
  onboarding,
}: Props) {
  const bestDay = dailyData.length > 0 ? Math.max(...dailyData) : 0;
  const topLink = topLinks[0] ?? null;

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-700">
      <OnboardingChecklist {...onboarding} />

      <div className="mb-8 flex flex-col gap-2">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
          Overview
        </h1>
        <p className="text-[14px] font-medium" style={{ color: "var(--text3)" }}>
          Real-time insights for your LinkForge profile.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Page Views"
          value={viewCount.toLocaleString()}
          change={viewChange}
          icon={(
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        />
        <StatCard
          label="Link Clicks"
          value={clickCount.toLocaleString()}
          change={clickChange}
          icon={(
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          )}
        />
        <StatCard
          label="Conversion Rate"
          value={`${ctr}%`}
          change={ctrChange}
          suffix="%"
          icon={(
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m22 2-7 20-4-9-9-4Z" />
              <path d="M22 2 11 13" />
            </svg>
          )}
        />
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SummaryCard
          eyebrow="Peak Day"
          value={bestDay > 0 ? `${bestDay}` : "No traffic yet"}
          detail={bestDay > 0 ? "Highest views in a single day during this 14-day window." : "Traffic summaries unlock once page views start coming in."}
        />
        <SummaryCard
          eyebrow="Top Link"
          value={topLink ? `${topLink.icon} ${topLink.title}` : "Waiting for clicks"}
          detail={topLink ? `${topLink.clicks.toLocaleString()} clicks so far.` : "Your most-clicked link will surface here."}
        />
        <SummaryCard
          eyebrow="Traffic Quality"
          value={`${ctr}% CTR`}
          detail={parseFloat(ctr) >= 10 ? "Strong clickthrough. Your visitors are engaging." : "Good candidate for testing titles, order, or thumbnails."}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Chart Card */}
        <div className="group relative overflow-hidden rounded-2xl border p-6 transition-all hover:border-[var(--accent)]/50"
             style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
          <div className="absolute top-0 right-0 h-32 w-32 bg-[var(--accent)]/5 blur-[60px]" />
          <div className="relative z-10">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">Audience Traffic</h3>
                <p className="text-xs opacity-50">Visualizing your growth over time</p>
              </div>
              <div className="flex gap-1 rounded-lg bg-black/20 p-1">
                <span className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white shadow-lg">
                  14D
                </span>
              </div>
            </div>
            <div className="h-[120px] w-full pt-4">
              <MiniChart data={dailyData} color="var(--accent)" height={120} showTooltip />
            </div>
          </div>
        </div>

        {/* Top Links Card */}
        <div className="group relative overflow-hidden rounded-2xl border p-6 transition-all hover:border-[var(--accent)]/50"
             style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
          <div className="absolute top-0 right-0 h-32 w-32 bg-fuchsia-500/5 blur-[60px]" />
          <div className="relative z-10">
            <h3 className="mb-1 text-lg font-bold">Top Performing Links</h3>
            <p className="mb-6 text-xs opacity-50">Which links get the most engagement</p>

            {topLinks.length === 0 ? (
              <div className="flex h-[120px] flex-col items-center justify-center rounded-xl bg-black/10 text-sm italic opacity-40">
                No engagement data yet
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {topLinks.map((link, idx) => {
                  const maxClicks = Math.max(...topLinks.map(l => l.clicks));
                  const percent = maxClicks > 0 ? (link.clicks / maxClicks) * 100 : 0;

                  return (
                    <div key={link.id} className="relative flex flex-col gap-1.5 p-2 transition-all hover:bg-white/5 rounded-lg group/link">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="text-lg">{link.icon}</span>
                          <span className="text-[14px] font-bold truncate max-w-[150px] sm:max-w-none">{link.title}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-black tracking-tight" style={{ color: "var(--accent)" }}>
                            {link.clicks.toLocaleString()}
                          </span>
                          <span className="text-[10px] uppercase font-bold opacity-30">clicks</span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/20">
                        <div
                          className="h-full bg-gradient-to-r from-[var(--accent)] to-fuchsia-500 transition-all duration-1000"
                          style={{ width: `${percent}%`, transitionDelay: `${idx * 100}ms` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  eyebrow,
  value,
  detail,
}: {
  eyebrow: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
      <div className="text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: "var(--text3)" }}>
        {eyebrow}
      </div>
      <div className="mt-2 text-lg font-black tracking-tight">{value}</div>
      <p className="mt-2 text-[13px] leading-relaxed" style={{ color: "var(--text3)" }}>
        {detail}
      </p>
    </div>
  );
}

function StatCard({
  label,
  value,
  change,
  suffix,
  icon,
}: {
  label: string;
  value: string;
  change: string | null;
  suffix?: string;
  icon: React.ReactNode;
}) {
  const isPositive = change !== null && parseFloat(change) >= 0;
  return (
    <div className="group relative overflow-hidden rounded-2xl border p-6 transition-all hover:border-[var(--accent)]/40 hover:shadow-2xl hover:shadow-[var(--accent)]/5"
         style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
      <div className="absolute -right-4 -top-4 h-16 w-16 opacity-10 transition-transform duration-500 group-hover:scale-110 group-hover:opacity-20">
        {icon}
      </div>

      <div className="relative z-10">
        <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: "var(--text3)" }}>
          {icon}
          {label}
        </div>
        <div className="flex items-end gap-3">
          <div className="text-[32px] font-black tracking-tighter sm:text-[40px] leading-none">{value}</div>
          {change !== null && (
            <div className="mb-1 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                 style={{
                   background: isPositive ? "var(--green)22" : "var(--red)22",
                   color: isPositive ? "var(--green)" : "var(--red)"
                 }}>
              {isPositive ? "\u2191" : "\u2193"} {Math.abs(parseFloat(change))}
              {suffix || "%"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
