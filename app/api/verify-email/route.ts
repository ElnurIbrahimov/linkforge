import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token } = body;

    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Token required" }, { status: 400 });
    }

    if (token.length !== 32) {
      return NextResponse.json({ error: "Invalid token" }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Find the email with this token
    const { data: emailRecord, error: fetchError } = await supabase
      .from("collected_emails")
      .select("id, email")
      .eq("verify_token", token)
      .limit(1)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: "Database error" }, { status: 500 });
    }

    if (!emailRecord) {
      return NextResponse.json({ error: "Invalid token" }, { status: 404 });
    }

    // Mark as verified
    const { error: updateError } = await supabase
      .from("collected_emails")
      .update({ verified: true, verify_token: null })
      .eq("id", emailRecord.id);

    if (updateError) {
      return NextResponse.json({ error: "Failed to verify" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, email: emailRecord.email });
  } catch (err) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}