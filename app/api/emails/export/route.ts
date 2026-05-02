import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { csvSafe } from "@/lib/constants";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!profile) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: emails } = await supabase
    .from("collected_emails")
    .select("email, created_at")
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false });

  if (!emails || emails.length === 0) {
    return new NextResponse("email,collected_at\n", {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": "attachment; filename=collected-emails.csv",
      },
    });
  }

  const csv = "email,collected_at\n" +
    emails.map(e => `${csvSafe(e.email)},${csvSafe(e.created_at)}`).join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": "attachment; filename=collected-emails.csv",
    },
  });
}