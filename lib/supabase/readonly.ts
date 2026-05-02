import { createClient } from "@supabase/supabase-js";

/**
 * Read-only Supabase client for public-facing pages.
 * Uses the anon key so RLS policies still apply — even though
 * the public page is server-rendered, this limits blast radius
 * if any code path is ever exposed or misused.
 *
 * The RLS policies in 001_initial.sql already allow public SELECT
 * on profiles, links, and social_links, so this client has exactly
 * the permissions it needs and nothing more.
 */
export function createReadOnlyClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
