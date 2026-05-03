import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { getOptionalEnv } from "@/lib/env";
import { incCounter } from "@/lib/metrics";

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

let redis: import("@upstash/redis").Redis | null = null;

async function getRedisClient() {
  const redisUrl = getOptionalEnv("REDIS_URL");
  if (!redisUrl) return null;

  if (!redis) {
    try {
      const { Redis } = await import("@upstash/redis");
      redis = new Redis({
        url: redisUrl,
        token: getOptionalEnv("REDIS_TOKEN") || "",
        retry: { retries: 2 },
      });
    } catch (err) {
      logger.warn("Failed to init Redis client", { error: String(err) });
      return null;
    }
  }
  return redis;
}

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

  const redisClient = await getRedisClient();

  if (redisClient) {
    try {
      const cached = await redisClient.get<CachedProfile>(`profile:${slug}`);
      if (cached && now - cached.fetchedAt < IN_MEMORY_TTL_MS) {
        incCounter("profile_cache_hits", { cache: "redis" });
        return cached;
      }
    } catch (err) {
      logger.warn("Redis get failed, falling back to in-memory", { error: String(err) });
    }
  }

  const memoryCached = slugCache.get(slug);
  if (memoryCached && now - memoryCached.fetchedAt < IN_MEMORY_TTL_MS) {
    incCounter("profile_cache_hits", { cache: "memory" });
    return memoryCached;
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
    if (memoryCached && now - memoryCached.fetchedAt < 60_000) {
      return memoryCached;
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

  incCounter("profile_cache_hits", { cache: "db" });

  if (redisClient) {
    try {
      await redisClient.set(`profile:${slug}`, entry, { ex: 5 });
    } catch (err) {
      logger.warn("Redis set failed", { error: String(err) });
    }
  }

  return entry;
}

export async function invalidateProfileCache(slug?: string): Promise<void> {
  if (slug) {
    slugCache.delete(slug);
  } else {
    slugCache.clear();
  }
  const redisClient = await getRedisClient();
  if (redisClient && slug) {
    try {
      await redisClient.del(`profile:${slug}`);
    } catch (err) {
      logger.warn("Redis del failed", { error: String(err) });
    }
  }
}

export async function invalidateAllProfileCache(): Promise<void> {
  slugCache.clear();
  const redisClient = await getRedisClient();
  if (redisClient) {
    try {
      const keys = await redisClient.keys("profile:*");
      if (keys.length > 0) {
        await redisClient.del(...keys);
      }
    } catch (err) {
      logger.warn("Redis keys del failed", { error: String(err) });
    }
  }
}