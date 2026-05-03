"use client";

import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/Card";
import { Activity } from "lucide-react";

interface CausalEffect {
  metric: string;
  ate: number | null;
  ci_lower: number | null;
  ci_upper: number | null;
  p_value: number | null;
  confoundedness_score: number | null;
}

interface Intervention {
  id: string;
  intervention_type: string;
  target_type: string;
  target_id: string | null;
  changed_fields: string[] | null;
  created_at: string;
  causal_effects?: CausalEffect[];
}

const INTERVENTION_LABELS: Record<string, string> = {
  link_title_change: "Link title changed",
  link_url_change: "Link URL changed",
  link_reorder: "Links reordered",
  link_toggle: "Link toggled",
  link_add: "Link added",
  link_delete: "Link deleted",
  profile_theme_change: "Theme changed",
  profile_css_change: "CSS updated",
  social_add: "Social link added",
  social_delete: "Social link removed",
  social_reorder: "Social links reordered",
};

export function CausalInsights() {
  const [insights, setInsights] = useState<Intervention[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/causal/insights")
      .then((res) => res.json())
      .then((data) => {
        setInsights(data.insights || []);
        setLoading(false);
      })
      .catch(() => {
        console.warn("Failed to fetch causal insights");
        setLoading(false);
      });
  }, []);

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-accent" />
          <CardTitle className="text-base">Causal Insights</CardTitle>
        </div>
        <CardDescription className="text-xs">
          What caused your metrics to change
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : insights.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="mb-2 rounded-full bg-muted p-3">
              <Activity className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-muted-foreground">Not enough data yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Make changes to your links and profile to start seeing causal insights
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {insights.map((intervention) => {
              const label = INTERVENTION_LABELS[intervention.intervention_type] || intervention.intervention_type;
              const date = new Date(intervention.created_at);
              const timeAgo = getTimeAgo(date);

              return (
                <div
                  key={intervention.id}
                  className="flex items-start justify-between rounded-lg border border-border p-3 transition-colors hover:bg-muted/30"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{label}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {intervention.changed_fields?.map((field) => (
                        <span
                          key={field}
                          className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-medium text-accent"
                        >
                          {field}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="ml-3 flex flex-col items-end text-[10px] text-muted-foreground">
                    <span>{timeAgo}</span>
                    <span className="mt-0.5 capitalize">{intervention.target_type.replace("_", " ")}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function getTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}