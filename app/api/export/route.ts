import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";

function csvSafe(val: string): string {
  let s = String(val ?? "").replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s}"`;
}

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: "No profile" }, { status: 404 });
    }

    const { data: events } = await supabase
      .from("analytics_events")
      .select("event_type, link_id, referrer, country, city, device_type, browser, created_at")
      .eq("profile_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(50000);

    if (!events || events.length === 0) {
      return new NextResponse("No data to export", { status: 200 });
    }

    const headers = Object.keys(events[0]);
    const csv = [
      headers.join(","),
      ...events.map((row) =>
        headers.map((h) => csvSafe(String(row[h as keyof typeof row] ?? ""))).join(",")
      ),
    ].join("\n");

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename=linkforge-analytics-${new Date().toISOString().split("T")[0]}.csv`,
      },
    });
  } catch (error) {
    logger.error("Export analytics failed", { error: String(error) });
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
