"use client";

import { useState, useEffect, useCallback } from "react";

interface SmartOrderingStatsData {
  enabled: boolean;
  total_rankings: number;
  high_confidence_links: number;
  segments_discovered: number;
  avg_predicted_ctr: number;
  ready: boolean;
  total_conversions?: number;
  total_conversion_value?: number;
  avg_value_per_click?: number;
}

export function SmartOrderingStats({ profileId }: { profileId: string }) {
  const [stats, setStats] = useState<SmartOrderingStatsData | null>(null);
  const [fetchError, setFetchError] = useState(false);
  const [computing, setComputing] = useState(false);
  const [computeResult, setComputeResult] = useState<string | null>(null);

  const fetchStats = useCallback(() => {
    setFetchError(false);
    fetch("/api/smart-ordering/stats")
      .then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      })
      .then((data) => setStats(data))
      .catch(() => {
        console.warn("Failed to fetch smart ordering stats");
        setFetchError(true);
      });
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats, computeResult]);

  const handleCompute = async () => {
    setComputing(true);
    setComputeResult(null);
    try {
      const res = await fetch("/api/smart-ordering/compute", { method: "POST" });
      const data = await res.json();
      if (data.ok) {
        setComputeResult(
          `Computed ${data.result?.rankings_computed ?? 0} rankings (CTR: ${((data.result?.global_ctr ?? 0) * 100).toFixed(1)}%)`,
        );
      } else {
        setComputeResult("Error computing rankings");
      }
    } catch {
      setComputeResult("Failed to compute rankings");
    }
    setComputing(false);
  };

  if (fetchError) {
    return (
      <div className="space-y-2">
        <div className="text-xs" style={{ color: "var(--red)" }}>Failed to load stats</div>
        <button onClick={fetchStats} className="text-xs underline" style={{ color: "var(--text3)" }}>Retry</button>
      </div>
    );
  }

  if (!stats) {
    return <div className="text-xs" style={{ color: "var(--text3)" }}>Loading stats...</div>;
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
            Segments
          </div>
          <div className="mt-0.5 text-lg font-bold">{stats.segments_discovered}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
            Rankings
          </div>
          <div className="mt-0.5 text-lg font-bold">{stats.total_rankings}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
            High Confidence
          </div>
          <div className="mt-0.5 text-lg font-bold">{stats.high_confidence_links}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
            Avg CTR
          </div>
          <div className="mt-0.5 text-lg font-bold">{(stats.avg_predicted_ctr * 100).toFixed(1)}%</div>
        </div>
        {stats.total_conversions !== undefined && (
          <>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
                Conversions
              </div>
              <div className="mt-0.5 text-lg font-bold">{stats.total_conversions}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
                Revenue
              </div>
              <div className="mt-0.5 text-lg font-bold">
                {stats.total_conversion_value != null ? `$${stats.total_conversion_value.toFixed(2)}` : "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
                Value/Click
              </div>
              <div className="mt-0.5 text-lg font-bold">
                {stats.avg_value_per_click != null ? `$${stats.avg_value_per_click.toFixed(3)}` : "—"}
              </div>
            </div>
          </>
        )}
      </div>

      {!stats.ready && (
        <div className="rounded-lg bg-[var(--accent)]/10 px-3 py-2.5 text-xs" style={{ color: "var(--text3)" }}>
          Smart Ordering needs more data to become effective. Keep sharing your page &mdash; it starts learning
          after ~50 page views.
        </div>
      )}

      <button
        onClick={handleCompute}
        disabled={computing}
        className="w-full rounded-lg border px-3.5 py-2.5 text-xs font-medium transition-colors hover:border-[var(--accent)] disabled:opacity-60"
        style={{ borderColor: "var(--border)", color: "var(--text2)" }}
      >
        {computing ? "Computing..." : "Recompute Rankings"}
      </button>

      {computeResult && <div className="text-xs" style={{ color: "var(--green)" }}>{computeResult}</div>}
    </div>
  );
}