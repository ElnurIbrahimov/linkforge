import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { zVerifyEmailToken, validateWithSchema } from "@/lib/validations";

/**
 * Verify email with token.
 * Tokens expire after 7 days for security.
 */
export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const validation = validateWithSchema(zVerifyEmailToken, body);
    if (!validation.success || !validation.data) {
      return NextResponse.json({ error: validation.errors?.[0] || "Invalid request" }, { status: 400 });
    }
    const { token } = validation.data;

    const supabase = createAdminClient();

    // Find the email with this token
    const { data: emailRecord, error: fetchError } = await supabase
      .from("collected_emails")
      .select("id, email, verify_token_expires_at")
      .eq("verify_token", token)
      .limit(1)
      .maybeSingle();

    if (fetchError) {
      logger.error("Email verification fetch failed", { error: fetchError.message });
      return NextResponse.json({ error: "Database error" }, { status: 500 });
    }

    if (!emailRecord) {
      // Deliberate delay to prevent timing attacks
      await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
      return NextResponse.json({ error: "Invalid token" }, { status: 404 });
    }

    // Check expiry
    if (emailRecord.verify_token_expires_at) {
      const expiresAt = new Date(emailRecord.verify_token_expires_at);
      if (expiresAt < new Date()) {
        logger.info("Email verification token expired");
        return NextResponse.json({ error: "Token has expired. Please submit your email again." }, { status: 410 });
      }
    }

    // Mark as verified using the token as the condition (atomic check + update)
    // This prevents race conditions: if two concurrent requests use the same token,
    // only one will match the row since verify_token is set to null after update.
    const { error: updateError, count } = await supabase
      .from("collected_emails")
      .update({ verified: true, verify_token: null, verify_token_expires_at: null })
      .eq("verify_token", token)
      .eq("id", emailRecord.id);

    if (updateError) {
      logger.error("Email verification update failed", { error: updateError.message });
      return NextResponse.json({ error: "Failed to verify" }, { status: 500 });
    }

    // If count is 0, another concurrent request already consumed the token
    if (count === 0) {
      return NextResponse.json({ error: "Token already used" }, { status: 409 });
    }

    const { data: updatedEmail } = await supabase
      .from("collected_emails")
      .select("id, profile_id, decision_id, click_id, link_id")
      .eq("id", emailRecord.id)
      .maybeSingle();

    if (updatedEmail) {
      await supabase.from("conversion_events").insert({
        profile_id: updatedEmail.profile_id,
        click_id: updatedEmail.click_id || null,
        decision_id: updatedEmail.decision_id || null,
        link_id: updatedEmail.link_id || null,
        event_name: "email_verified",
        value: 0.0,
        currency: "USD",
        source: "internal",
      });
    }

    logger.info("Email verified successfully", { email: emailRecord.email });
    return NextResponse.json({ ok: true, email: emailRecord.email });
  } catch (err) {
    logger.error("Email verification error", { error: String(err) });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}