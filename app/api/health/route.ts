import { NextResponse } from "next/server";
import { createReadOnlyClient } from "@/lib/supabase/readonly";
import { logger } from "@/lib/logger";

/**
 * Health check endpoint for monitoring and load balancers.
 * Verifies Supabase connectivity and schema readiness.
 * Returns only public status; detailed errors logged server-side.
 */
export async function GET() {
  try {
    const supabase = createReadOnlyClient();
    const { error } = await supabase.from("profiles").select("id").limit(1);

    if (error) {
      logger.error("Health check failed: database error", { error: error.message });
      return NextResponse.json(
        { status: "degraded" },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { status: "healthy", version: "1.0.0", timestamp: new Date().toISOString() },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    logger.error("Health check failed: exception", { error: String(err) });
    return NextResponse.json(
      { status: "degraded" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
