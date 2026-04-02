import { createClient } from "./server";
import { redirect } from "next/navigation";

/**
 * Get the authenticated user's profile in a server component.
 * Redirects to /login if unauthenticated, /setup if no profile exists.
 * Returns the Supabase client, auth user, and profile data.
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

  if (error || !profile) redirect("/setup");

  // Profile is guaranteed non-null after the redirect guard above.
  // The Supabase select("*") return type matches our Profile interface.
  return { supabase, user, profile: profile! };
}
