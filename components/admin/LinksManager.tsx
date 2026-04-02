"use client";

import { useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import type { Link } from "@/lib/types";
import { ALLOWED_IMAGE_EXTENSIONS, MAX_UPLOAD_SIZE } from "@/lib/constants";

interface Props {
  profileId: string;
  initialLinks: Link[];
  clickCounts: Record<string, number>;
}

export function LinksManager({ profileId, initialLinks, clickCounts }: Props) {
  const [links, setLinks] = useState<Link[]>(initialLinks);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newIcon, setNewIcon] = useState("🔗");
  const [newType, setNewType] = useState("link");
  const [savingAdd, setSavingAdd] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const dragItem = useRef<number | null>(null);
  const dragOver = useRef<number | null>(null);
  const router = useRouter();
  const supabase = createClient();

  const saveOrder = async (updatedLinks: Link[]) => {
    const prev = links;
    const ordered = updatedLinks.map((l, i) => ({ ...l, sort_order: i }));
    setLinks(ordered);
    try {
      await Promise.all(
        ordered.map((l) =>
          supabase.from("links").update({ sort_order: l.sort_order }).eq("id", l.id)
        )
      );
      router.refresh();
    } catch {
      setLinks(prev);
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
    const items = [...links];
    const [dragged] = items.splice(dragItem.current, 1);
    items.splice(dragOver.current, 0, dragged);
    dragItem.current = null;
    dragOver.current = null;
    saveOrder(items);
  };

  const toggleLink = async (id: string) => {
    const link = links.find((l) => l.id === id);
    if (!link) return;
    const updated = !link.enabled;
    setLinks(links.map((l) => (l.id === id ? { ...l, enabled: updated } : l)));
    await supabase.from("links").update({ enabled: updated }).eq("id", id);
    router.refresh();
  };

  const addLink = async () => {
    if (!newTitle || (newType !== "header" && !newUrl)) return;
    setSavingAdd(true);

    const { data } = await supabase
      .from("links")
      .insert({
        profile_id: profileId,
        title: newTitle,
        url: newType === "header" ? "#" : newUrl,
        icon: newIcon,
        link_type: newType,
        sort_order: links.length,
      })
      .select()
      .single();

    if (data) {
      setLinks([...links, data]);
      setNewTitle("");
      setNewUrl("");
      setNewIcon("🔗");
      setNewType("link");
      setAdding(false);
      router.refresh();
    }
    setSavingAdd(false);
  };

  const deleteLink = async (id: string) => {
    setDeletingId(id);
    setLinks(links.filter((l) => l.id !== id));
    await supabase.from("links").delete().eq("id", id);
    setDeletingId(null);
    router.refresh();
  };

  const setLinkField = (id: string, field: string, value: string) => {
    setLinks(links.map((l) => (l.id === id ? { ...l, [field]: value } : l)));
  };

  const persistLink = async (id: string, field: string, value: string) => {
    await supabase
      .from("links")
      .update({ [field]: value })
      .eq("id", id);
    router.refresh();
  };

  return (
    <>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="mb-1 text-2xl font-bold tracking-tight">Links</h1>
          <p className="text-[13px]" style={{ color: "var(--text3)" }}>
            Drag to reorder. Toggle to show/hide.
          </p>
        </div>
        <button
          onClick={() => setAdding(true)}
          className="rounded-lg px-[18px] py-2.5 text-[13px] font-semibold text-white transition-all hover:brightness-110"
          style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
        >
          + Add Link
        </button>
      </div>

      {/* Add form */}
      {adding && (
        <div
          className="mb-4 rounded-xl border p-4"
          style={{ background: "var(--bg2)", borderColor: "var(--accent)" }}
        >
          <div className="mb-3 flex gap-2">
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
              style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
            >
              <option value="link">Link</option>
              <option value="header">Header</option>
              <option value="embed">Embed</option>
            </select>
            <input
              value={newIcon}
              onChange={(e) => setNewIcon(e.target.value)}
              className="w-14 rounded-lg border px-2 py-2 text-center text-sm"
              style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
              placeholder="🔗"
            />
          </div>
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="mb-2 w-full rounded-lg border px-3 py-2 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
            placeholder="Link title"
            autoFocus
          />
          {newType !== "header" && (
            <input
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              className="mb-3 w-full rounded-lg border px-3 py-2 text-sm"
              style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
              placeholder="https://..."
            />
          )}
          <div className="flex gap-2">
            <button
              onClick={addLink}
              disabled={savingAdd}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              style={{ background: "var(--accent)" }}
            >
              {savingAdd ? "Adding..." : "Add"}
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
      {links.length === 0 && !adding && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-16 text-center" style={{ borderColor: "var(--border)" }}>
          <div className="mb-3 text-4xl">🔗</div>
          <h3 className="mb-1 text-lg font-bold">No links yet</h3>
          <p className="mb-4 text-sm" style={{ color: "var(--text3)" }}>
            Add your first link to get started
          </p>
          <button
            onClick={() => setAdding(true)}
            className="rounded-lg px-5 py-2.5 text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
          >
            + Add Your First Link
          </button>
        </div>
      )}

      {/* Links list */}
      {links.map((link, index) => {
        const isActive = (!link.starts_at || new Date(link.starts_at) <= new Date()) && (!link.expires_at || new Date(link.expires_at) > new Date());
        const statusBadge = !link.starts_at && !link.expires_at ? null : isActive ? null : link.starts_at && new Date(link.starts_at) > new Date() ? "Scheduled" : "Expired";

        return (
        <div
          key={link.id}
          draggable
          onDragStart={() => handleDragStart(index)}
          onDragEnter={() => handleDragEnter(index)}
          onDragEnd={handleDragEnd}
          onDragOver={(e) => e.preventDefault()}
          className="mb-2 flex items-center gap-3 rounded-[10px] border border-transparent px-3.5 py-3.5 transition-colors hover:border-[var(--border)]"
          style={{ background: "var(--bg3)", opacity: link.enabled && isActive ? 1 : 0.5 }}
        >
          <span className="cursor-grab select-none text-base" style={{ color: "var(--text3)" }} aria-label="Drag to reorder" role="button">
            ⠿
          </span>
          <span className="w-7 text-center text-xl">{link.icon}</span>
          <div className="min-w-0 flex-1">
            {editing === link.id ? (
              <div className="space-y-1.5">
                <input
                  value={link.title}
                  onChange={(e) => setLinkField(link.id, "title", e.target.value)}
                  onBlur={(e) => persistLink(link.id, "title", e.target.value)}
                  className="w-full rounded border px-2 py-1 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
                />
                {link.link_type !== "header" && (
                  <input
                    value={link.url}
                    onChange={(e) => setLinkField(link.id, "url", e.target.value)}
                    onBlur={(e) => persistLink(link.id, "url", e.target.value)}
                    className="w-full rounded border px-2 py-1 text-sm"
                    style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
                  />
                )}
                {/* Thumbnail Upload */}
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer rounded border px-2 py-1 text-[11px]" style={{ borderColor: "var(--border)", color: "var(--text2)" }}>
                    {link.thumbnail_url ? "Change Thumbnail" : "Add Thumbnail"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > MAX_UPLOAD_SIZE) { alert("Max file size is 5MB"); return; }
                        if (!file.type.startsWith("image/")) { alert("Only image files allowed"); return; }
                        const ext = file.name.split(".").pop()?.toLowerCase();
                        if (!ext || !ALLOWED_IMAGE_EXTENSIONS.includes(ext)) { alert("Unsupported format"); return; }
                        const path = `thumbnails/${link.id}.${ext}`;
                        const { error } = await supabase.storage
                          .from("avatars")
                          .upload(path, file, { upsert: true });
                        if (!error) {
                          const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
                          setLinkField(link.id, "thumbnail_url", urlData.publicUrl);
                          persistLink(link.id, "thumbnail_url", urlData.publicUrl);
                        }
                      }}
                    />
                  </label>
                  {link.thumbnail_url && (
                    <span className="text-[10px]" style={{ color: "var(--green)" }}>
                      ✓ Has thumbnail
                    </span>
                  )}
                </div>
                {/* Scheduling */}
                <div className="mt-2 flex gap-2">
                  <div className="flex-1">
                    <label className="block text-[10px] mb-0.5" style={{ color: "var(--text3)" }}>Starts at</label>
                    <input
                      type="datetime-local"
                      value={link.starts_at ? new Date(link.starts_at).toISOString().slice(0, 16) : ""}
                      onChange={(e) => {
                        const val = e.target.value ? new Date(e.target.value).toISOString() : null;
                        setLinkField(link.id, "starts_at", val || "");
                        persistLink(link.id, "starts_at", val || "");
                      }}
                      className="w-full rounded border px-2 py-1 text-xs"
                      style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-[10px] mb-0.5" style={{ color: "var(--text3)" }}>Expires at</label>
                    <input
                      type="datetime-local"
                      value={link.expires_at ? new Date(link.expires_at).toISOString().slice(0, 16) : ""}
                      onChange={(e) => {
                        const val = e.target.value ? new Date(e.target.value).toISOString() : null;
                        setLinkField(link.id, "expires_at", val || "");
                        persistLink(link.id, "expires_at", val || "");
                      }}
                      className="w-full rounded border px-2 py-1 text-xs"
                      style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
                    />
                  </div>
                </div>
                {(link.starts_at || link.expires_at) && (
                  <div className="mt-1 flex items-center gap-2 text-[10px]" style={{ color: "var(--accent)" }}>
                    ⏰ Scheduled
                    {link.starts_at && <span>from {new Date(link.starts_at).toLocaleDateString()}</span>}
                    {link.expires_at && <span>until {new Date(link.expires_at).toLocaleDateString()}</span>}
                  </div>
                )}
                <button
                  onClick={() => setEditing(null)}
                  className="text-xs font-medium"
                  style={{ color: "var(--accent)" }}
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                  <div className="truncate text-sm font-medium">
                    {link.title}
                    {statusBadge && (
                      <span className="ml-2 rounded px-1.5 py-0.5 text-[9px] font-bold" style={{ background: "var(--accent)", color: "#fff" }}>
                        {statusBadge}
                      </span>
                    )}
                    {(link.starts_at || link.expires_at) && !statusBadge && (
                      <span className="text-[10px]" style={{ color: "var(--accent)" }}> ⏰</span>
                    )}
                  </div>
                  {link.link_type === "link" && (
                    <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--text3)" }}>
                      {(clickCounts[link.id] || 0).toLocaleString()} clicks
                    </div>
                  )}
                  {link.link_type !== "header" && (
                    <div className="truncate text-[11px] font-mono" style={{ color: "var(--text3)" }}>
                      {link.url}
                    </div>
                  )}
              </>
            )}
          </div>

          {/* Toggle */}
          <label className="relative inline-block h-[22px] w-[38px]">
            <input
              type="checkbox"
              checked={link.enabled}
              onChange={() => toggleLink(link.id)}
              aria-label={`Toggle ${link.title} visibility`}
              className="peer sr-only"
            />
            <span
              className="absolute inset-0 cursor-pointer rounded-full border transition-colors peer-checked:border-[var(--accent)] peer-checked:bg-[var(--accent)]"
              style={{ background: "var(--bg)", borderColor: "var(--border)" }}
            />
            <span className="absolute bottom-[2px] left-[2px] h-4 w-4 rounded-full transition-transform peer-checked:translate-x-4 peer-checked:bg-white" style={{ background: "var(--text3)" }} />
          </label>

          {/* Edit */}
          <button
            onClick={() => setEditing(editing === link.id ? null : link.id)}
            className="rounded-lg border px-2.5 py-1.5 text-xs"
            style={{ borderColor: "var(--border)", color: "var(--text2)" }}
          >
            ✏️
          </button>

          {/* Delete */}
          <button
            onClick={() => deleteLink(link.id)}
            disabled={deletingId === link.id}
            className="rounded-lg border px-2.5 py-1.5 text-xs disabled:opacity-50"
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
          + Add New Link
        </button>
      )}
    </>
  );
}
