"use client";

import { useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { SOCIAL_PLATFORMS } from "@/lib/types";
import type { SocialLink } from "@/lib/types";

interface Props {
  profileId: string;
  initialSocialLinks: SocialLink[];
}

export function SocialsManager({ profileId, initialSocialLinks }: Props) {
  const [socials, setSocials] = useState<SocialLink[]>(initialSocialLinks);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [newPlatform, setNewPlatform] = useState<string>(SOCIAL_PLATFORMS[0].id);
  const [newUrl, setNewUrl] = useState("");
  const dragItem = useRef<number | null>(null);
  const dragOver = useRef<number | null>(null);
  const router = useRouter();
  const supabase = createClient();

  const getPlatform = (id: string) =>
    SOCIAL_PLATFORMS.find((p) => p.id === id);

  const saveOrder = async (updatedSocials: SocialLink[]) => {
    const prev = socials;
    const ordered = updatedSocials.map((s, i) => ({ ...s, sort_order: i }));
    setSocials(ordered);
    try {
      await Promise.all(
        ordered.map((s) =>
          supabase.from("social_links").update({ sort_order: s.sort_order }).eq("id", s.id)
        )
      );
      router.refresh();
    } catch {
      setSocials(prev);
    }
  };

  const handleDragStart = (index: number) => {
    dragItem.current = index;
  };

  const handleDragEnter = (index: number) => {
    dragOver.current = index;
  };

  const handleDragEnd = () => {
    if (dragItem.current === null || dragOver.current === null) return;
    const items = [...socials];
    const [dragged] = items.splice(dragItem.current, 1);
    items.splice(dragOver.current, 0, dragged);
    dragItem.current = null;
    dragOver.current = null;
    saveOrder(items);
  };

  const addSocial = async () => {
    if (!newUrl) return;

    const { data } = await supabase
      .from("social_links")
      .insert({
        profile_id: profileId,
        platform: newPlatform,
        url: newUrl,
        sort_order: socials.length,
      })
      .select()
      .single();

    if (data) {
      setSocials([...socials, data]);
      setNewPlatform(SOCIAL_PLATFORMS[0].id);
      setNewUrl("");
      setAdding(false);
      router.refresh();
    }
  };

  const deleteSocial = async (id: string) => {
    setSocials(socials.filter((s) => s.id !== id));
    await supabase.from("social_links").delete().eq("id", id);
    router.refresh();
  };

  const startEditing = (social: SocialLink) => {
    setEditingId(social.id);
    setEditUrl(social.url);
  };

  const saveEdit = async (id: string) => {
    setSocials(socials.map((s) => (s.id === id ? { ...s, url: editUrl } : s)));
    await supabase.from("social_links").update({ url: editUrl }).eq("id", id);
    setEditingId(null);
    setEditUrl("");
    router.refresh();
  };

  return (
    <>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="mb-1 text-2xl font-bold tracking-tight">Socials</h1>
          <p className="text-[13px]" style={{ color: "var(--text3)" }}>
            Drag to reorder. Click URL to edit inline.
          </p>
        </div>
        <button
          onClick={() => setAdding(true)}
          className="rounded-lg px-[18px] py-2.5 text-[13px] font-semibold text-white transition-all hover:brightness-110"
          style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
        >
          + Add Social Link
        </button>
      </div>

      {/* Add form */}
      {adding && (
        <div
          className="mb-4 rounded-xl border p-4"
          style={{ background: "var(--bg2)", borderColor: "var(--accent)" }}
        >
          <select
            value={newPlatform}
            onChange={(e) => setNewPlatform(e.target.value)}
            className="mb-2 w-full rounded-lg border px-3 py-2 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
          >
            {SOCIAL_PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.icon} {p.label}
              </option>
            ))}
          </select>
          <input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            className="mb-3 w-full rounded-lg border px-3 py-2 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
            placeholder={newPlatform === "email" ? "you@example.com" : "https://..."}
            autoFocus
          />
          <div className="flex gap-2">
            <button
              onClick={addSocial}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-white"
              style={{ background: "var(--accent)" }}
            >
              Add
            </button>
            <button
              onClick={() => setAdding(false)}
              className="rounded-lg border px-4 py-2 text-sm"
              style={{ borderColor: "var(--border)", color: "var(--text2)" }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {socials.length === 0 && !adding && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-16 text-center" style={{ borderColor: "var(--border)" }}>
          <div className="mb-3 text-4xl">🌐</div>
          <h3 className="mb-1 text-lg font-bold">No social links yet</h3>
          <p className="mb-4 text-sm" style={{ color: "var(--text3)" }}>
            Add your social media profiles
          </p>
          <button
            onClick={() => setAdding(true)}
            className="rounded-lg px-5 py-2.5 text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
          >
            + Add Social Link
          </button>
        </div>
      )}

      {/* Social links list */}
      {socials.map((social, index) => {
        const platform = getPlatform(social.platform);
        return (
          <div
            key={social.id}
            draggable
            onDragStart={() => handleDragStart(index)}
            onDragEnter={() => handleDragEnter(index)}
            onDragEnd={handleDragEnd}
            onDragOver={(e) => e.preventDefault()}
            className="mb-2 flex items-center gap-3 rounded-[10px] border border-transparent px-3.5 py-3.5 transition-colors hover:border-[var(--border)]"
            style={{ background: "var(--bg3)" }}
          >
            <span className="cursor-grab select-none text-base" style={{ color: "var(--text3)" }}>
              ⠿
            </span>
            <span className="w-7 text-center text-xl">{platform?.icon ?? "🌐"}</span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">{platform?.label ?? social.platform}</div>
              {editingId === social.id ? (
                <input
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  onBlur={() => saveEdit(social.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveEdit(social.id);
                    if (e.key === "Escape") {
                      setEditingId(null);
                      setEditUrl("");
                    }
                  }}
                  className="mt-1 w-full rounded border px-2 py-1 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
                  autoFocus
                />
              ) : (
                <div
                  className="cursor-pointer truncate text-[11px] font-mono hover:text-[var(--accent)]"
                  style={{ color: "var(--text3)" }}
                  onClick={() => startEditing(social)}
                >
                  {social.url}
                </div>
              )}
            </div>

            {/* Delete */}
            <button
              onClick={() => deleteSocial(social.id)}
              className="rounded-lg border px-2.5 py-1.5 text-xs"
              style={{ borderColor: "var(--border)", color: "var(--red)" }}
            >
              🗑️
            </button>
          </div>
        );
      })}

      {!adding && (
        <button
          onClick={() => setAdding(true)}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-[10px] border-2 border-dashed py-3.5 text-[13px] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          style={{ borderColor: "var(--border)", color: "var(--text3)" }}
        >
          + Add Social Link
        </button>
      )}
    </>
  );
}
