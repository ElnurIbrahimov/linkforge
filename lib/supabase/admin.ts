import { createClient } from "@supabase/supabase-js";

const SUPABASE_SERVICE_URL = process.env.SUPABASE_SERVICE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;

export function createAdminClient() {
  return createClient(SUPABASE_SERVICE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}