import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const supabase = createAdminClient();
  const { data: pending } = await supabase
    .from("webhook_queue")
    .select("*")
    .lte("next_retry_at", new Date().toISOString())
    .lt("attempts", 5)
    .limit(10);

  if (!pending) return NextResponse.json({ processed: 0 });

  let processed = 0;
  for (const job of pending) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      await fetch(job.webhook_url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: job.payload,
        signal: controller.signal,
      });
      await supabase.from("webhook_queue").delete().eq("id", job.id);
      processed++;
    } catch {
      await supabase.from("webhook_queue").update({
        attempts: job.attempts + 1,
        next_retry_at: new Date(Date.now() + (job.attempts + 1) * 5 * 60 * 1000).toISOString(),
      }).eq("id", job.id);
    } finally {
      clearTimeout(timeout);
    }
  }

  return NextResponse.json({ processed });
}