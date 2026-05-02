import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

export type InterventionType =
  | "link_title_change"
  | "link_url_change"
  | "link_reorder"
  | "link_toggle"
  | "link_add"
  | "link_delete"
  | "profile_theme_change"
  | "profile_css_change"
  | "social_add"
  | "social_delete"
  | "social_reorder";

interface InterventionSnapshot {
  [key: string]: unknown;
}

export async function logIntervention(
  profileId: string,
  type: InterventionType,
  targetType: "link" | "profile" | "social_link",
  targetId: string | null,
  before: InterventionSnapshot,
  after: InterventionSnapshot
): Promise<void> {
  const changedFields = Object.keys(before).filter(
    k => JSON.stringify(before[k]) !== JSON.stringify(after[k])
  );
  if (changedFields.length === 0) return;

  const adminClient = createAdminClient();
  try {
    await adminClient.from("interventions").insert({
      profile_id: profileId,
      intervention_type: type,
      target_type: targetType,
      target_id: targetId,
      before_snapshot: before,
      after_snapshot: after,
      changed_fields: changedFields,
    });
  } catch (err) {
    logger.error("Failed to log intervention", { error: String(err), profileId, type, targetId });
  }
}