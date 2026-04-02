import { NextResponse } from "next/server";
import { getAuthProfile } from "@/lib/supabase/auth";

const MAX_DISPLAY_NAME_LENGTH = 75;
const MAX_CUSTOM_CSS_LENGTH = 5000;

export async function PATCH(request: Request) {
  const { supabase, profile } = await getAuthProfile();
  if (!supabase || !profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { display_name, custom_css } = body;

  if (display_name !== undefined) {
    if (typeof display_name !== "string") {
      return NextResponse.json({ error: "display_name must be a string" }, { status: 400 });
    }
    if (display_name.length > MAX_DISPLAY_NAME_LENGTH) {
      return NextResponse.json(
        { error: `display_name must be at most ${MAX_DISPLAY_NAME_LENGTH} characters` },
        { status: 400 }
      );
    }
  }

  if (custom_css !== undefined) {
    if (typeof custom_css !== "string") {
      return NextResponse.json({ error: "custom_css must be a string" }, { status: 400 });
    }
    if (custom_css.length > MAX_CUSTOM_CSS_LENGTH) {
      return NextResponse.json(
        { error: `custom_css must be at most ${MAX_CUSTOM_CSS_LENGTH} characters` },
        { status: 400 }
      );
    }
  }

  const updates: Record<string, unknown> = {};
  if (display_name !== undefined) updates.display_name = display_name;
  if (custom_css !== undefined) updates.custom_css = custom_css;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const { error } = await supabase.from("profiles").update(updates).eq("id", profile.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}