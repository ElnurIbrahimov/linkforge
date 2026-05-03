import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { validateUrlForSsrf } from "@/lib/security";
import { incCounter } from "@/lib/metrics";
import * as crypto from "crypto";

const CRON_SECRET = process.env.CRON_SECRET;

/**
 * Generate HMAC-SHA256 signature for webhook payload.
 * The receiving endpoint can verify this to ensure authenticity.
 */
function generateSignature(payload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
}

export async function GET(request: Request) {
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  
  const supabase = createAdminClient();
  
  const { data: pending } = await supabase
    .from("webhook_queue")
    .select("id, profile_id, event_type, payload, webhook_url, attempts, next_retry_at")
    .lte("next_retry_at", new Date().toISOString())
    .lt("attempts", 5)
    .limit(10);

  if (!pending || pending.length === 0) {
    return NextResponse.json({ processed: 0 });
  }

  let processed = 0;
  let failed = 0;
  const webhookSecret = process.env.WEBHOOK_SECRET || CRON_SECRET;

  for (const job of pending) {
    // Validate webhook URL before retrying
    if (!validateUrlForSsrf(job.webhook_url)) {
      logger.warn("Invalid webhook URL, deleting job", { 
        jobId: job.id, 
      });
      await supabase.from("webhook_queue").delete().eq("id", job.id);
      continue;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    
    try {
      // Generate signature for webhook verification
      const timestamp = Date.now().toString();
      const signature = generateSignature(`${timestamp}.${job.payload}`, webhookSecret);
      
      const response = await fetch(job.webhook_url, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-LinkForge-Signature": `sha256=${signature}`,
          "X-LinkForge-Timestamp": timestamp,
        },
        body: job.payload,
        signal: controller.signal,
      });
      
      if (response.ok) {
        await supabase.from("webhook_queue").delete().eq("id", job.id);
        processed++;
        incCounter("webhook_deliveries_total", { status: "success" });
        logger.info("Webhook delivered", { jobId: job.id, eventType: job.event_type });
      } else {
        // Server returned error - retry with exponential backoff
        const newAttempts = job.attempts + 1;
        
        if (newAttempts >= 5) {
          await supabase.from("webhook_queue").delete().eq("id", job.id);
          incCounter("webhook_deliveries_total", { status: "failed" });
          logger.warn("Webhook permanently failed after max retries", { 
            jobId: job.id, 
            status: response.status,
          });
        } else {
          // Exponential backoff: 2^attempts minutes
          const nextRetry = new Date(Date.now() + Math.pow(2, newAttempts) * 60 * 1000);
          await supabase.from("webhook_queue").update({
            attempts: newAttempts,
            next_retry_at: nextRetry.toISOString(),
          }).eq("id", job.id);
          failed++;
        }
      }
    } catch (err) {
      const newAttempts = job.attempts + 1;
      
      if (newAttempts >= 5) {
        await supabase.from("webhook_queue").delete().eq("id", job.id);
        incCounter("webhook_deliveries_total", { status: "failed" });
        logger.warn("Webhook permanently failed", { 
          jobId: job.id, 
          error: String(err),
        });
      } else {
        const nextRetry = new Date(Date.now() + Math.pow(2, newAttempts) * 60 * 1000);
        await supabase.from("webhook_queue").update({
          attempts: newAttempts,
          next_retry_at: nextRetry.toISOString(),
        }).eq("id", job.id);
        failed++;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  return NextResponse.json({ processed, failed });
}