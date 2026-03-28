import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST() {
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
      return NextResponse.json({ error: "No profile found" }, { status: 404 });
    }

    // Delete profile — CASCADE handles all child tables (links, social_links, analytics_events, collected_emails)
    const { error: deleteError } = await supabase
      .from("profiles")
      .delete()
      .eq("id", profile.id);

    if (deleteError) {
      return NextResponse.json({ error: "Failed to delete account data" }, { status: 500 });
    }

    // Delete the auth user using admin client
    const adminClient = createAdminClient();
    const { error: authError } = await adminClient.auth.admin.deleteUser(user.id);

    if (authError) {
      // Profile data is deleted but auth user remains — still sign them out
      console.error("Failed to delete auth user:", authError.message);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete account" }, { status: 500 });
  }
}
