import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

const CRON_SECRET = process.env.CRON_SECRET;
const RESEND_API_KEY = process.env.RESEND_API_KEY;

export async function GET(request: Request) {
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  const { data: pending } = await supabase
    .from("email_queue")
    .select("*")
    .lte("next_retry_at", new Date().toISOString())
    .lt("attempt", 5)
    .order("created_at", { ascending: true })
    .limit(20);

  if (!pending || pending.length === 0) {
    return NextResponse.json({ processed: 0 });
  }

  let processed = 0;
  let failed = 0;

  for (const job of pending) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "LinkForge <no-reply@resend.ideart.workers.dev>",
          to: job.to_email,
          subject: job.subject,
          html: job.html,
        }),
        signal: controller.signal,
      });

      if (response.ok) {
        await supabase.from("email_queue").delete().eq("id", job.id);
        processed++;
      } else {
        const newAttempt = job.attempt + 1;
        if (newAttempt >= 5) {
          await supabase.from("email_queue").delete().eq("id", job.id);
          logger.warn("Email permanently failed after max retries", { jobId: job.id });
        } else {
          const nextRetry = new Date(Date.now() + Math.pow(2, newAttempt) * 60_000);
          await supabase.from("email_queue").update({ attempt: newAttempt, next_retry_at: nextRetry.toISOString() }).eq("id", job.id);
        }
        failed++;
      }
    } catch (err) {
      const newAttempt = job.attempt + 1;
      if (newAttempt >= 5) {
        await supabase.from("email_queue").delete().eq("id", job.id);
        logger.warn("Email permanently failed", { jobId: job.id, error: String(err) });
      } else {
        const nextRetry = new Date(Date.now() + Math.pow(2, newAttempt) * 60_000);
        await supabase.from("email_queue").update({ attempt: newAttempt, next_retry_at: nextRetry.toISOString() }).eq("id", job.id);
        failed++;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return NextResponse.json({ processed, failed });
}
