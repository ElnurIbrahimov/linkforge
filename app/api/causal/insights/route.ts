import { NextResponse } from "next/server";
import { getAuthProfile } from "@/lib/supabase/auth";

export async function GET() {
  const { supabase, profile } = await getAuthProfile();
  if (!supabase || !profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: interventions, error } = await supabase
    .from("interventions")
    .select("*, causal_effects(metric, ate, ci_lower, ci_upper, p_value, confoundedness_score)")
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json({ error: "Failed to fetch insights" }, { status: 500 });
  }

  return NextResponse.json({ insights: interventions || [] });
}