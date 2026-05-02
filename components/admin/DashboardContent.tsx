"use client";

import { motion, Variants } from "framer-motion";
import { Eye, Pointer, LineChart } from "lucide-react";
import { MiniChart } from "@/components/admin/MiniChart";
import { OnboardingChecklist } from "@/components/admin/OnboardingChecklist";
import { CausalInsights } from "@/components/admin/CausalInsights";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/Card";
import { cn } from "@/lib/utils";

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

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 24 },
  },
};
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
  const bestDay = dailyData.length > 0 ? dailyData.reduce((a, b) => a > b ? a : b, 0) : 0;
  const topLink = topLinks[0] ?? null;

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-700">
      <OnboardingChecklist {...onboarding} />

      <div className="mb-8 flex flex-col gap-2">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
          Overview
        </h1>
        <p className="text-sm font-medium text-muted-foreground">
          Real-time insights for your LinkForge profile.
        </p>
      </div>

      {/* Stats Grid */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <StatCard
          label="Page Views"
          value={viewCount.toLocaleString()}
          change={viewChange}
          icon={Eye}
        />
        <StatCard
          label="Link Clicks"
          value={clickCount.toLocaleString()}
          change={clickChange}
          icon={Pointer}
        />
        <StatCard
          label="Conversion Rate"
          value={`${ctr}%`}
          change={ctrChange}
          suffix="%"
          icon={LineChart}
        />
      </motion.div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-3"
      >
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
      </motion.div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
      >
        {/* Chart Card */}
        <motion.div variants={itemVariants} className="h-full">
          <Card className="group relative overflow-hidden transition-all hover:border-accent/50 h-full border-border bg-card">
            <div className="absolute top-0 right-0 h-32 w-32 bg-accent/5 blur-[60px]" />
            <div className="relative z-10 flex flex-col h-full">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex flex-col gap-1">
                  <CardTitle className="text-lg font-bold">Audience Traffic</CardTitle>
                  <CardDescription className="text-xs opacity-50">Visualizing your growth over time</CardDescription>
                </div>
                <div className="flex gap-1 rounded-lg bg-black/20 p-1">
                  <span className="rounded-md bg-accent px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-black shadow-lg">
                    14D
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex-1 pt-4">
                <div className="h-[120px] w-full">
                  <MiniChart data={dailyData} color="var(--accent)" height={120} showTooltip />
                </div>
              </CardContent>
            </div>
          </Card>
        </motion.div>

        {/* Top Links Card */}
        <motion.div variants={itemVariants} className="h-full">
          <Card className="group relative overflow-hidden transition-all hover:border-accent/50 h-full border-border bg-card">
            <div className="absolute top-0 right-0 h-32 w-32 bg-fuchsia-500/5 blur-[60px]" />
            <div className="relative z-10 flex flex-col h-full">
              <CardHeader className="pb-2">
                <CardTitle className="mb-1 text-lg font-bold">Top Performing Links</CardTitle>
                <CardDescription className="mb-4 text-xs opacity-50">Which links get the most engagement</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                {topLinks.length === 0 ? (
                  <div className="flex h-[120px] flex-col items-center justify-center rounded-xl bg-black/10 text-sm italic opacity-40">
                    No engagement data yet
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {topLinks.map((link, idx) => {
                      const maxClicks = topLinks.reduce((a, b) => a > b.clicks ? a : b.clicks, 0);
                      const percent = maxClicks > 0 ? (link.clicks / maxClicks) * 100 : 0;

                      return (
                        <div key={link.id} className="relative flex flex-col gap-1.5 p-2 transition-all hover:bg-white/5 rounded-lg group/link">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <span className="text-lg">{link.icon}</span>
                              <span className="text-[14px] font-bold truncate max-w-[150px] sm:max-w-none">{link.title}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[13px] font-black tracking-tight text-accent">
                                {link.clicks.toLocaleString()}
                              </span>
                              <span className="text-[10px] uppercase font-bold opacity-30">clicks</span>
                            </div>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/20">
                            <motion.div
                              className="h-full bg-gradient-to-r from-accent to-fuchsia-500"
                              initial={{ width: 0 }}
                              animate={{ width: `${percent}%` }}
                              transition={{ duration: 1, delay: idx * 0.1, ease: "easeOut" }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </div>
          </Card>
        </motion.div>
      </motion.div>

      {/* Causal Insights Card */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="mt-6"
      >
        <motion.div variants={itemVariants}>
          <CausalInsights />
        </motion.div>
      </motion.div>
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
    <motion.div variants={itemVariants} className="h-full">
      <Card className="h-full border-border bg-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-[11px] font-bold uppercase tracking-[1.5px] text-muted-foreground">
            {eyebrow}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-lg font-black tracking-tight">{value}</div>
          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
            {detail}
          </p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function StatCard({
  label,
  value,
  change,
  suffix,
  icon: Icon,
}: {
  label: string;
  value: string;
  change: string | null;
  suffix?: string;
  icon: React.ElementType;
}) {
  const isPositive = change !== null && parseFloat(change) >= 0;
  return (
    <motion.div variants={itemVariants} className="h-full">
      <Card className="group relative overflow-hidden transition-all hover:border-accent/40 hover:shadow-2xl hover:shadow-accent/5 h-full border-border bg-card">
        <div className="absolute -right-4 -top-4 h-16 w-16 opacity-10 transition-transform duration-500 group-hover:scale-110 group-hover:opacity-20 text-accent">
          <Icon className="w-full h-full" />
        </div>

        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[1.5px] text-muted-foreground">
            <Icon className="h-4 w-4" />
            {label}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3">
            <div className="text-[32px] font-black tracking-tighter sm:text-[40px] leading-none">{value}</div>
            {change !== null && (
              <div className={cn(
                "mb-1 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider",
                isPositive 
                  ? "bg-emerald-500/15 text-emerald-500" 
                  : "bg-red-500/15 text-red-500"
              )}>
                {isPositive ? "\u2191" : "\u2193"} {Math.abs(parseFloat(change))}
                {suffix}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
