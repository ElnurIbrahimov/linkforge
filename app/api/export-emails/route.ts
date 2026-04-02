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

    const { data: { user } } = await supabase.auth.getUser();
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

    const { data: emails } = await supabase
      .from("collected_emails")
      .select("email, created_at")
      .eq("profile_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(50000);

    if (!emails || emails.length === 0) {
      return new NextResponse("No emails collected yet", { status: 200 });
    }

    const csv = [
      "email,collected_at",
      ...emails.map((e) => `${csvSafe(e.email)},${csvSafe(e.created_at)}`),
    ].join("\n");

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename=linkforge-emails-${new Date().toISOString().split("T")[0]}.csv`,
      },
    });
  } catch (error) {
    logger.error("Export emails failed", { error: String(error) });
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
