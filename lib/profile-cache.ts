import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

interface CachedProfile {
  id: string;
  slug: string;
  webhook_url: string | null;
  collect_emails: boolean;
  smart_ordering_enabled: boolean;
  smart_link_ids: string[] | null;
  fetchedAt: number;
}

const IN_MEMORY_TTL_MS = 5_000;
const IN_MEMORY_MAX_SIZE = 500;

const slugCache = new Map<string, CachedProfile>();

function cleanStaleInMemoryEntries() {
  const now = Date.now();
  for (const [key, entry] of slugCache) {
    if (now - entry.fetchedAt >= 60_000) slugCache.delete(key);
  }
  if (slugCache.size > IN_MEMORY_MAX_SIZE) {
    const oldest = [...slugCache.entries()]
      .sort((a, b) => a[1].fetchedAt - b[1].fetchedAt)
      .slice(0, slugCache.size - IN_MEMORY_MAX_SIZE);
    for (const [key] of oldest) slugCache.delete(key);
  }
}

export async function getProfile(slug?: string): Promise<{
  id: string;
  slug: string;
  webhook_url: string | null;
  collect_emails: boolean;
  smart_ordering_enabled: boolean;
  smart_link_ids: string[] | null;
} | null> {
  if (!slug) {
    logger.warn("getProfile called without slug");
    return null;
  }

  const now = Date.now();

  const cached = slugCache.get(slug);
  if (cached && now - cached.fetchedAt < IN_MEMORY_TTL_MS) {
    return cached;
  }

  cleanStaleInMemoryEntries();

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, slug, webhook_url, collect_emails, smart_ordering_enabled, smart_link_ids")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !data) {
    logger.warn("Profile cache miss: failed to fetch", { error: error?.message, slug });
    if (cached && now - cached.fetchedAt < 60_000) {
      return cached;
    }
    return null;
  }

  const entry: CachedProfile = {
    id: data.id,
    slug: data.slug,
    webhook_url: data.webhook_url,
    collect_emails: data.collect_emails,
    smart_ordering_enabled: data.smart_ordering_enabled ?? false,
    smart_link_ids: typeof data.smart_link_ids === "string"
      ? JSON.parse(data.smart_link_ids)
      : Array.isArray(data.smart_link_ids) ? data.smart_link_ids : null,
    fetchedAt: now,
  };

  slugCache.set(slug, entry);
  return entry;
}

export function invalidateProfileCache(): void {
  slugCache.clear();
}