"use client";

import { useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Link } from "@/lib/types";
import { useRouter } from "next/navigation";
import { ALLOWED_IMAGE_EXTENSIONS, MAX_UPLOAD_SIZE } from "@/lib/constants";

interface Props {
  link: Link;
  index: number;
  editing: string | null;
  clickCount: number;
  onEdit: (id: string | null) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onFieldChange: (id: string, field: string, value: string) => void;
  onPersist: (id: string, field: string, value: string) => void;
  onDebouncedPersist: (id: string, field: string, value: string) => void;
  onReorder?: (fromIndex: number, toIndex: number) => void;
}

export function LinkItem({
  link,
  index,
  editing,
  clickCount,
  onEdit,
  onToggle,
  onDelete,
  onFieldChange,
  onPersist,
  onDebouncedPersist,
  onReorder,
}: Props) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const dragStartIndex = useRef<number | null>(null);
  const router = useRouter();
  const supabase = createClient();

  const isActive =
    (!link.starts_at || new Date(link.starts_at) <= new Date()) &&
    (!link.expires_at || new Date(link.expires_at) > new Date());
  const statusBadge =
    !link.starts_at && !link.expires_at
      ? null
      : isActive
      ? null
      : link.starts_at && new Date(link.starts_at) > new Date()
      ? "Scheduled"
      : "Expired";

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    onDelete(id);
    setDeletingId(null);
  };

  const handleThumbnailUpload = async (file: File) => {
    if (file.size > MAX_UPLOAD_SIZE) {
      alert("Max file size is 5MB");
      return;
    }
    if (!file.type.startsWith("image/")) {
      alert("Only image files allowed");
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !ALLOWED_IMAGE_EXTENSIONS.includes(ext)) {
      alert("Unsupported format");
      return;
    }
    const path = `thumbnails/${link.id}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (!error) {
      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
      onFieldChange(link.id, "thumbnail_url", urlData.publicUrl);
      onPersist(link.id, "thumbnail_url", urlData.publicUrl);
    }
  };

  const handleDragStart = () => { dragStartIndex.current = index; };
  const handleDragEnter = () => {};
  const handleDragEnd = () => {
    if (dragStartIndex.current !== null && dragStartIndex.current !== index) {
      onReorder?.(dragStartIndex.current, index);
    }
    dragStartIndex.current = null;
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onDragEnter={handleDragEnter}
      onDragEnd={handleDragEnd}
      onDragOver={(e) => e.preventDefault()}
      className="mb-2 flex items-center gap-3 rounded-[10px] border border-transparent px-3.5 py-3.5 transition-colors hover:border-[var(--border)]"
      style={{ background: "var(--bg3)", opacity: link.enabled && isActive ? 1 : 0.5 }}>
      <span
        className="cursor-grab select-none text-base"
        style={{ color: "var(--text3)" }}
        aria-label="Drag to reorder"
        role="button"
      >
        ⠿
      </span>
      <span className="w-7 text-center text-xl">{link.icon}</span>
      <div className="min-w-0 flex-1">
        {editing === link.id ? (
          <LinkEditForm
            link={link}
            onFieldChange={onFieldChange}
            onPersist={onPersist}
            onDebouncedPersist={onDebouncedPersist}
            onDone={() => onEdit(null)}
            onThumbnailUpload={handleThumbnailUpload}
          />
        ) : (
          <LinkDisplay
            link={link}
            statusBadge={statusBadge}
            clickCount={clickCount}
          />
        )}
      </div>

      <label className="relative inline-block h-[22px] w-[38px]">
        <input
          type="checkbox"
          checked={link.enabled}
          onChange={() => onToggle(link.id)}
          aria-label={`Toggle ${link.title} visibility`}
          className="peer sr-only"
        />
        <span
          className="absolute inset-0 cursor-pointer rounded-full border transition-colors peer-checked:border-[var(--accent)] peer-checked:bg-[var(--accent)]"
          style={{ background: "var(--bg)", borderColor: "var(--border)" }}
        />
        <span
          className="absolute bottom-[2px] left-[2px] h-4 w-4 rounded-full transition-transform peer-checked:translate-x-4 peer-checked:bg-white"
          style={{ background: "var(--text3)" }}
        />
      </label>

      <button
        onClick={() => onEdit(editing === link.id ? null : link.id)}
        className="rounded-lg border px-2.5 py-1.5 text-xs"
        style={{ borderColor: "var(--border)", color: "var(--text2)" }}
      >
        ✏️
      </button>

      <button
        onClick={() => handleDelete(link.id)}
        disabled={deletingId === link.id}
        className="rounded-lg border px-2.5 py-1.5 text-xs disabled:opacity-50"
        style={{ borderColor: "var(--border)", color: "var(--red)" }}
      >
        🗑️
      </button>
    </div>
  );
}

function LinkDisplay({
  link,
  statusBadge,
  clickCount,
}: {
  link: Link;
  statusBadge: string | null;
  clickCount: number;
}) {
  return (
    <>
      <div className="truncate text-sm font-medium">
        {link.title}
        {statusBadge && (
          <span
            className="ml-2 rounded px-1.5 py-0.5 text-[9px] font-bold"
            style={{ background: "var(--accent)", color: "#fff" }}
          >
            {statusBadge}
          </span>
        )}
        {(link.starts_at || link.expires_at) && !statusBadge && (
          <span className="text-[10px]" style={{ color: "var(--accent)" }}>
            {" "}
            ⏰
          </span>
        )}
      </div>
      {link.link_type === "link" && (
        <div
          className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide"
          style={{ color: "var(--text3)" }}
        >
          {clickCount.toLocaleString()} clicks
        </div>
      )}
      {link.link_type !== "header" && (
        <div className="truncate text-[11px] font-mono" style={{ color: "var(--text3)" }}>
          {link.url}
        </div>
      )}
    </>
  );
}

function LinkEditForm({
  link,
  onFieldChange,
  onPersist,
  onDebouncedPersist,
  onDone,
  onThumbnailUpload,
}: {
  link: Link;
  onFieldChange: (id: string, field: string, value: string) => void;
  onPersist: (id: string, field: string, value: string) => void;
  onDebouncedPersist: (id: string, field: string, value: string) => void;
  onDone: () => void;
  onThumbnailUpload: (file: File) => void;
}) {
  return (
    <div className="space-y-1.5">
      <input
        value={link.title}
        onChange={(e) => onFieldChange(link.id, "title", e.target.value)}
        onBlur={(e) => onPersist(link.id, "title", e.target.value)}
        className="w-full rounded border px-2 py-1 text-sm"
        style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
      />
      {link.link_type !== "header" && (
        <input
          value={link.url}
          onChange={(e) => onFieldChange(link.id, "url", e.target.value)}
          onBlur={(e) => onPersist(link.id, "url", e.target.value)}
          className="w-full rounded border px-2 py-1 text-sm"
          style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
        />
      )}
      <div className="flex items-center gap-2">
        <label className="cursor-pointer rounded border px-2 py-1 text-[11px]" style={{ borderColor: "var(--border)", color: "var(--text2)" }}>
          {link.thumbnail_url ? "Change Thumbnail" : "Add Thumbnail"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onThumbnailUpload(file);
            }}
          />
        </label>
        {link.thumbnail_url && (
          <span className="text-[10px]" style={{ color: "var(--green)" }}>
            ✓ Has thumbnail
          </span>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        <div className="flex-1">
          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--text3)" }}>
            Starts at
          </label>
          <input
            type="datetime-local"
            value={link.starts_at ? new Date(link.starts_at).toISOString().slice(0, 16) : ""}
            onChange={(e) => {
              const val = e.target.value ? new Date(e.target.value).toISOString() : null;
              onFieldChange(link.id, "starts_at", val || "");
              onDebouncedPersist(link.id, "starts_at", val || "");
            }}
            className="w-full rounded border px-2 py-1 text-xs"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
          />
        </div>
        <div className="flex-1">
          <label className="mb-0.5 block text-[10px]" style={{ color: "var(--text3)" }}>
            Expires at
          </label>
          <input
            type="datetime-local"
            value={link.expires_at ? new Date(link.expires_at).toISOString().slice(0, 16) : ""}
            onChange={(e) => {
              const val = e.target.value ? new Date(e.target.value).toISOString() : null;
              onFieldChange(link.id, "expires_at", val || "");
              onDebouncedPersist(link.id, "expires_at", val || "");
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
        onClick={onDone}
        className="text-xs font-medium"
        style={{ color: "var(--accent)" }}
      >
        Done
      </button>
    </div>
  );
}
