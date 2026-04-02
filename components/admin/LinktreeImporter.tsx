"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

interface ImportedLink {
  title: string;
  url: string;
  selected: boolean;
}

export function LinktreeImporter() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [links, setLinks] = useState<ImportedLink[]>([]);
  const [profileInfo, setProfileInfo] = useState<{ name: string | null; bio: string | null } | null>(null);
  const [done, setDone] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setLinks([]);

    try {
      const res = await fetch("/api/import-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to import");
        setLoading(false);
        return;
      }

      if (data.links.length === 0) {
        setError("No links found on that page. The page might be private or have a different structure.");
        setLoading(false);
        return;
      }

      setLinks(data.links.map((l: { title: string; url: string }) => ({ ...l, selected: true })));
      setProfileInfo({ name: data.profileName, bio: data.profileBio });
    } catch {
      setError("Failed to fetch. Check the URL and try again.");
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    const selectedLinks = links.filter((l) => l.selected);

    // Get profile
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError("Not authenticated. Please log in again.");
      setSaving(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!profile) {
      setError("Profile not found.");
      setSaving(false);
      return;
    }

    // Get current max sort_order
    const { data: existingLinks } = await supabase
      .from("links")
      .select("sort_order")
      .eq("profile_id", profile.id)
      .order("sort_order", { ascending: false })
      .limit(1);

    const startOrder = existingLinks && existingLinks.length > 0 ? existingLinks[0].sort_order + 1 : 0;

    // Insert all selected links
    const { error } = await supabase.from("links").insert(
      selectedLinks.map((l, i) => ({
        profile_id: profile.id,
        title: l.title,
        url: l.url,
        icon: "🔗",
        sort_order: startOrder + i,
      }))
    );

    if (error) {
      setError("Failed to save links");
      setSaving(false);
      return;
    }

    setDone(true);
    setSaving(false);
  };

  const toggleLink = (index: number) => {
    setLinks(links.map((l, i) => (i === index ? { ...l, selected: !l.selected } : l)));
  };

  const toggleAll = () => {
    const allSelected = links.every((l) => l.selected);
    setLinks(links.map((l) => ({ ...l, selected: !allSelected })));
  };

  if (done) {
    return (
      <>
        <h1 className="mb-1 text-2xl font-bold tracking-tight">Import Complete</h1>
        <p className="mb-6 text-[13px]" style={{ color: "var(--text3)" }}>
          {links.filter((l) => l.selected).length} links imported successfully!
        </p>
        <button
          onClick={() => router.push("/admin/links")}
          className="rounded-lg px-[18px] py-2.5 text-[13px] font-semibold text-white transition-all hover:brightness-110"
          style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
        >
          Go to Links →
        </button>
      </>
    );
  }

  return (
    <>
      <h1 className="mb-1 text-2xl font-bold tracking-tight">Import from Linktree</h1>
      <p className="mb-6 text-[13px]" style={{ color: "var(--text3)" }}>
        Paste your Linktree URL to import all your links automatically
      </p>

      {/* URL input */}
      <form onSubmit={handleImport} className="mb-6">
        <div className="flex gap-2">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://linktr.ee/yourusername"
            required
            className="flex-1 rounded-lg border px-3 py-2.5 text-sm"
            style={{ background: "var(--bg2)", borderColor: "var(--border)", color: "var(--text)" }}
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg px-[18px] py-2.5 text-[13px] font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
            style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
          >
            {loading ? "Scanning..." : "Import"}
          </button>
        </div>
      </form>

      {error && (
        <div className="mb-4 rounded-lg border px-4 py-3 text-sm" style={{ borderColor: "var(--red)", color: "var(--red)", background: "rgba(248,113,113,0.1)" }}>
          {error}
        </div>
      )}

      {/* Profile info */}
      {profileInfo && (profileInfo.name || profileInfo.bio) && (
        <div className="mb-4 rounded-xl border p-4" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
          <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text3)" }}>Found Profile</div>
          {profileInfo.name && <div className="text-sm font-semibold">{profileInfo.name}</div>}
          {profileInfo.bio && <div className="text-xs mt-0.5" style={{ color: "var(--text2)" }}>{profileInfo.bio}</div>}
        </div>
      )}

      {/* Link preview */}
      {links.length > 0 && (
        <>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold">
              Found {links.length} links
            </span>
            <button onClick={toggleAll} className="text-xs" style={{ color: "var(--accent)" }}>
              {links.every((l) => l.selected) ? "Deselect all" : "Select all"}
            </button>
          </div>

          {links.map((link, i) => (
            <div
              key={link.url}
              className="mb-2 flex items-center gap-3 rounded-[10px] px-3.5 py-3 transition-colors"
              style={{ background: link.selected ? "var(--bg3)" : "var(--bg2)", opacity: link.selected ? 1 : 0.5 }}
            >
              <input
                type="checkbox"
                checked={link.selected}
                onChange={() => toggleLink(i)}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{link.title}</div>
                <div className="truncate text-[11px] font-mono" style={{ color: "var(--text3)" }}>{link.url}</div>
              </div>
            </div>
          ))}

          <button
            onClick={handleSave}
            disabled={saving || links.filter((l) => l.selected).length === 0}
            className="mt-4 w-full rounded-lg py-2.5 text-[13px] font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
            style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
          >
            {saving
              ? "Saving..."
              : `Import ${links.filter((l) => l.selected).length} Links`}
          </button>
        </>
      )}
    </>
  );
}
