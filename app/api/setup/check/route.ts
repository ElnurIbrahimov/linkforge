import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

/**
 * Health check: verifies database schema is ready.
 * Called by the setup wizard before showing the account creation form.
 */
export async function GET() {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !anonKey || !key) {
      return NextResponse.json({
        ready: false,
        step: "env",
        message: "Supabase environment variables are missing. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in your Vercel project settings.",
      });
    }

    const supabase = createAdminClient();

    // Check if profiles table exists
    const { error } = await supabase.from("profiles").select("id").limit(1);

    if (error?.code === "42P01" || error?.message?.includes("does not exist")) {
      return NextResponse.json({
        ready: false,
        step: "schema",
        message: "Database tables not found. Run the migration SQL in your Supabase SQL Editor.",
      });
    }

    if (error) {
      logger.error("Setup check connection error", { code: error.code, message: error.message });
      return NextResponse.json({
        ready: false,
        step: "connection",
        message: `Database connection error: ${error.message}`,
      });
    }

    const { error: rateLimitError } = await supabase.from("request_rate_limits").select("key").limit(1);

    if (rateLimitError?.code === "42P01" || rateLimitError?.message?.includes("does not exist")) {
      return NextResponse.json({
        ready: false,
        step: "schema",
        message: "Database schema is out of date. Run the latest migration SQL again to add analytics rollups and persistent rate limiting.",
      });
    }

    const { error: rpcError } = await supabase.rpc("get_dashboard_metrics", {
      p_profile_id: "00000000-0000-0000-0000-000000000000",
      p_days: 14,
      p_top_links: 5,
    });

    if (rpcError && (rpcError.message?.includes("function") || rpcError.code === "42883")) {
      return NextResponse.json({
        ready: false,
        step: "schema",
        message: "Database schema is out of date. Run the latest migration SQL again to install the analytics SQL functions.",
      });
    }

    // Check if a profile already exists (setup already completed)
    const { data: profile } = await supabase.from("profiles").select("id").limit(1).maybeSingle();

    return NextResponse.json({
      ready: true,
      hasProfile: !!profile,
    });
  } catch (error) {
    logger.error("Setup check failed", { error: String(error) });
    return NextResponse.json({
      ready: false,
      step: "connection",
      message: "Could not connect to Supabase. Check your environment variables.",
    });
  }
}
