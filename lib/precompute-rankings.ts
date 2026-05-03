import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { valueAwareThompsonSort, type SmartLinkParam } from "@/lib/smart-ordering";

const SEGMENTS_TO_PRECOMPUTE = [
  "desktop|*|*",
  "mobile|*|*",
  "tablet|*|*",
  "desktop|US|*",
  "mobile|US|*",
  "desktop|GB|*",
  "mobile|GB|*",
  "desktop|DE|*",
  "mobile|DE|*",
  "*|*|*",
];

export async function precomputeRankingsForProfile(
  profileId: string,
  links: SmartLinkParam[],
  weightClick: number,
  weightVerifiedEmail: number,
  weightConversion: number
): Promise<void> {
  const supabase = createAdminClient();

  const segments = SEGMENTS_TO_PRECOMPUTE.map(segmentKey => ({
    segmentKey,
    ranked: valueAwareThompsonSort(links, weightClick, weightVerifiedEmail, weightConversion),
  }));

  for (const { segmentKey, ranked } of segments) {
    const linkIds = ranked.map(l => l.id);
    await supabase.from("smart_link_rankings_cache").upsert(
      {
        profile_id: profileId,
        segment_key: segmentKey,
        link_ids: linkIds,
        computed_at: new Date().toISOString(),
      },
      { onConflict: "profile_id,segment_key" }
    );
  }

  logger.info(`Precomputed ${segments.length} segment rankings for profile ${profileId}`);
}
