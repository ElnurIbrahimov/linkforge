import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Health check endpoint for monitoring and load balancers.
 * Verifies Supabase connectivity and schema readiness.
 */
export async function GET() {
  const start = Date.now();

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("profiles").select("id").limit(1);

    const latency = Date.now() - start;

    if (error) {
      return NextResponse.json(
        { status: "degraded", db: "error", error: error.message, latency },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { status: "healthy", db: "connected", latency },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { status: "unhealthy", db: "unreachable", latency: Date.now() - start },
      { status: 503 }
    );
  }
}
