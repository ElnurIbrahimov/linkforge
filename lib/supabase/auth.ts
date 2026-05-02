import { createClient } from "./server";
import { redirect } from "next/navigation";

/**
 * Get the authenticated user's profile in a server component.
 * Redirects to /login if unauthenticated, /setup if no profile exists.
 * Throws on actual DB errors to avoid redirect loops.
 */
export async function getAuthProfile() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (!profile) redirect("/setup");

  if (error) throw new Error(`Failed to load profile: ${error.message}`);

  return { supabase, user, profile };
}
