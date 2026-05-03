import { createClient } from "@supabase/supabase-js";
import { getEnv, getOptionalEnv } from "@/lib/env";

const SUPABASE_SERVICE_URL = getOptionalEnv("SUPABASE_SERVICE_URL") || getEnv("NEXT_PUBLIC_SUPABASE_URL");

export function createAdminClient() {
  return createClient(SUPABASE_SERVICE_URL, getEnv("SUPABASE_SERVICE_ROLE_KEY"));
}