import { ImageResponse } from "next/og";
import { createReadOnlyClient } from "@/lib/supabase/readonly";

export const runtime = "nodejs";
export const revalidate = 3600;

export async function GET(request: Request) {
  const headers = new Headers();
  headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400");

  const url = new URL(request.url);
  const slug = url.searchParams.get("u");

  if (!slug) {
    return new Response("Missing ?u= parameter", { status: 400 });
  }

  const supabase = createReadOnlyClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, bio, avatar_url")
    .eq("slug", slug)
    .single();

  const name = profile?.display_name || "LinkForge";
  const bio = profile?.bio || "My link-in-bio page";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          background: "linear-gradient(145deg, #0f0c29, #302b63, #24243e)",
          color: "#fff",
          fontFamily: "system-ui, sans-serif",
          padding: "60px",
        }}
      >
        <div style={{ fontSize: 72, fontWeight: 900, letterSpacing: "-0.04em", textAlign: "center", lineHeight: 1.1 }}>
          {name}
        </div>
        <div style={{ fontSize: 28, opacity: 0.5, marginTop: 24, textAlign: "center", maxWidth: 800, lineHeight: 1.4 }}>
          {bio}
        </div>
        <div style={{ position: "absolute", bottom: 40, fontSize: 18, opacity: 0.2, letterSpacing: "0.3em", textTransform: "uppercase" as const, fontWeight: 900 }}>
          LinkForge
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers }
  );
}
