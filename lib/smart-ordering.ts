import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { buildSegmentKey } from "@/lib/context-key";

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
  verified_email_alpha?: number;
  verified_email_beta?: number;
  conversion_alpha?: number;
  conversion_beta?: number;
  avg_conversion_value?: number;
  expected_value?: number;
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

export function valueAwareThompsonSort<T extends SmartLinkParam>(
  links: T[],
  weightClick: number,
  weightVerifiedEmail: number,
  weightConversion: number
): T[] {
  const samples = links.map(l => {
    const clickSample = thompsonSample(l.alpha, l.beta);
    const emailSample = thompsonSample(
      l.verified_email_alpha ?? 0.001,
      l.verified_email_beta ?? 0.999
    );
    const convSample = thompsonSample(
      l.conversion_alpha ?? 0.001,
      l.conversion_beta ?? 0.999
    );
    const avgValue = l.avg_conversion_value ?? 0;
    const score =
      clickSample * weightClick +
      emailSample * weightVerifiedEmail +
      convSample * avgValue * weightConversion;
    return { link: l, sample: score };
  });
  samples.sort((a, b) => b.sample - a.sample);
  return samples.map(s => s.link);
}

function ucb1Score(alpha: number, beta: number): number {
  const visits = alpha + beta - 2;
  if (visits === 0) return Infinity;
  const mean = alpha / (alpha + beta);
  const exploration = Math.sqrt(2 * Math.log(Math.max(1, visits)) / visits);
  return mean + exploration;
}

export function ucb1Sort<T extends { alpha: number; beta: number }>(links: T[]): T[] {
  return [...links].sort((a, b) => {
    const scoreA = ucb1Score(a.alpha, a.beta);
    const scoreB = ucb1Score(b.alpha, b.beta);
    return scoreB - scoreA;
  });
}

export interface BanditArm {
  id: string;
  alpha: number;
  beta: number;
  visits: number;
}

export function epsilonGreedySelect<T extends BanditArm>(
  arms: T[],
  epsilon = 0.1,
  totalVisits: number
): string {
  if (Math.random() < epsilon) {
    const weights = arms.map(a => Math.max(1, totalVisits - a.visits));
    const totalWeight = weights.reduce((s, w) => s + w, 0);
    let r = Math.random() * totalWeight;
    for (let i = 0; i < arms.length; i++) {
      r -= weights[i];
      if (r <= 0) return arms[i].id;
    }
    return arms[arms.length - 1].id;
  }
  const total = arms.reduce((s, a) => s + a.visits, 0);
  let bestId = arms[0].id;
  let bestScore = -Infinity;
  for (const arm of arms) {
    const visits = arm.visits === 0 ? arm.alpha + arm.beta - 2 : arm.visits;
    const score = ucb1Score(arm.alpha, arm.beta);
    if (score > bestScore) {
      bestScore = score;
      bestId = arm.id;
    }
  }
  return bestId;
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

  const { data: cached } = await supabase
    .from("smart_link_rankings_cache")
    .select("link_ids, computed_at")
    .eq("profile_id", profileId)
    .eq("segment_key", segmentKey)
    .maybeSingle();

  const cacheAge = cached?.computed_at
    ? Date.now() - new Date(cached.computed_at).getTime()
    : Infinity;

  if (cached && cacheAge < 5 * 60 * 1000) {
    const linkIds = cached.link_ids as string[];
    const { data: allParams } = await supabase.rpc("get_smart_ranking_params", {
      p_profile_id: profileId,
      p_segment_key: segmentKey,
    });
    if (!allParams) return [];
    const paramMap = new Map((allParams as SmartLinkParam[]).map(p => [p.id, p]));
    return linkIds.map(id => paramMap.get(id)).filter(Boolean) as SmartLinkParam[];
  }

  const { data, error } = await supabase.rpc("get_smart_ranking_params", {
    p_profile_id: profileId,
    p_segment_key: segmentKey,
  });
  if (error || !data) return [];
  return data as SmartLinkParam[];
}