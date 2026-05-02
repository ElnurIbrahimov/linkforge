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