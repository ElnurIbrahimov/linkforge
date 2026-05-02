import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

export interface SmartRankingStats {
  enabled: boolean;
  total_rankings: number;
  high_confidence_links: number;
  segments_discovered: number;
  avg_predicted_ctr: number;
  ready: boolean;
}

export interface SmartLinkParam {
  id: string;
  title: string;
  url: string;
  icon: string;
  thumbnail_url: string;
  link_type: string;
  alpha: number;
  beta: number;
  confidence: string;
  sort_position: number;
}

function gammaSample(shape: number): number {
  if (shape < 1) return gammaSample(shape + 1) * Math.pow(Math.random(), 1 / shape);
  let d = shape - 1 / 3;
  let c = 1 / Math.sqrt(9 * d);
  while (true) {
    let x: number, v: number;
    do {
      x = normalSample();
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    let u = Math.random();
    if (u < 1 - 0.0331 * (x * x) * (x * x)) return d * v;
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

function normalSample(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function thompsonSample(alpha: number, beta: number): number {
  const g1 = gammaSample(alpha);
  const g2 = gammaSample(beta);
  return g1 / (g1 + g2);
}

export function thompsonSort<T extends { alpha: number; beta: number }>(links: T[]): T[] {
  const samples = links.map(l => ({ link: l, sample: thompsonSample(l.alpha, l.beta) }));
  samples.sort((a, b) => b.sample - a.sample);
  return samples.map(s => s.link);
}

export function buildSegmentKey(deviceType: string, country: string | null, hour: number): string {
  const device = deviceType || "*";
  const region = country || "*";
  const timeOfDay =
    hour >= 6 && hour < 12
      ? "morning"
      : hour >= 12 && hour < 18
        ? "afternoon"
        : hour >= 18
          ? "evening"
          : "night";
  return `${device}|${region}|${timeOfDay}`;
}

export async function getSmartOrderingStats(profileId: string): Promise<SmartRankingStats> {
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc("get_smart_ordering_stats", {
    p_profile_id: profileId,
  });

  if (error || !data) {
    logger.warn("Failed to get smart ordering stats", { error: error?.message, profileId });
    return {
      enabled: false,
      total_rankings: 0,
      high_confidence_links: 0,
      segments_discovered: 0,
      avg_predicted_ctr: 0,
      ready: false,
    };
  }

  return data as SmartRankingStats;
}

export async function computeSmartRankings(profileId: string): Promise<unknown> {
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc("compute_smart_rankings", {
    p_profile_id: profileId,
  });

  if (error) {
    logger.error("Smart ranking computation failed", { error: error.message, profileId });
    throw error;
  }

  return data;
}

export async function getSmartRankedLinks(
  profileId: string,
  segmentKey: string
): Promise<string[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("get_smart_ranked_links", {
    p_profile_id: profileId,
    p_segment_key: segmentKey,
  });
  if (error || !data) return [];
  return (data as { id: string }[]).map((r) => r.id);
}

export async function getSmartRankingParams(
  profileId: string,
  segmentKey: string
): Promise<SmartLinkParam[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("get_smart_ranking_params", {
    p_profile_id: profileId,
    p_segment_key: segmentKey,
  });
  if (error || !data) return [];
  return data as SmartLinkParam[];
}