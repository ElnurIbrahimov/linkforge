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

    const { count: failedWebhookCount } = await supabase
      .from("failed_webhooks")
      .select("*", { count: "exact", head: true });

    if (error) {
      logger.error("Health check failed: database error", { error: error.message });
      return NextResponse.json(
        { status: "degraded" },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const isDegraded = failedWebhookCount !== null && failedWebhookCount > 0;
    const status = isDegraded ? "degraded" : "healthy";

    return NextResponse.json(
      {
        status,
        version: "1.0.0",
        timestamp: new Date().toISOString(),
        ...(isDegraded && { failed_webhooks_count: failedWebhookCount }),
      },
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
