"use client";

import { useState, useEffect, useRef } from "react";

const UNFURL_DELAY_MS = 800;

interface UnfurlData {
  title: string | null;
  description: string | null;
  image: string | null;
}

interface Props {
  onAdd: (data: { title: string; url: string; icon: string; link_type: string }) => void;
  onCancel: () => void;
  saving: boolean;
}

export function AddLinkForm({ onAdd, onCancel, saving }: Props) {
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newIcon, setNewIcon] = useState("🔗");
  const [newType, setNewType] = useState("link");
  const [unfurlData, setUnfurlData] = useState<UnfurlData | null>(null);
  const [unfurlLoading, setUnfurlLoading] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!newUrl || newType === "header") {
      setUnfurlData(null);
      return;
    }

    try {
      new URL(newUrl);
    } catch {
      setUnfurlData(null);
      return;
    }

    const timer = setTimeout(async () => {
      setUnfurlLoading(true);
      try {
        const res = await fetch("/api/unfurl", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: newUrl }),
        });
        if (!mountedRef.current) return;
        if (res.ok) {
          const data = await res.json();
          setUnfurlData(data);
        } else {
          setUnfurlData(null);
        }
      } catch {
        if (mountedRef.current) setUnfurlData(null);
      } finally {
        if (mountedRef.current) setUnfurlLoading(false);
      }
    }, UNFURL_DELAY_MS);

    return () => clearTimeout(timer);
  }, [newUrl, newType]);

  return (
    <div
      className="mb-4 rounded-xl border p-4"
      style={{ background: "var(--bg2)", borderColor: "var(--accent)" }}
    >
      {unfurlLoading && (
        <div className="mb-3 flex items-center gap-2 text-sm" style={{ color: "var(--text3)" }}>
          <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-solid border-current border-r-transparent"></span>
          Fetching preview...
        </div>
      )}

      {unfurlData && !unfurlLoading && (unfurlData.title || unfurlData.description || unfurlData.image) && (
        <div
          className="mb-3 overflow-hidden rounded-lg border"
          style={{ background: "var(--bg)", borderColor: "var(--border)" }}
        >
          {unfurlData.image && (
            <div className="relative aspect-video w-full overflow-hidden">
              <img
                src={unfurlData.image}
                alt=""
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            </div>
          )}
          <div className="p-3">
            {unfurlData.title && (
              <div className="mb-1 font-semibold text-sm line-clamp-2" style={{ color: "var(--text)" }}>
                {unfurlData.title}
              </div>
            )}
            {unfurlData.description && (
              <div className="text-xs line-clamp-2" style={{ color: "var(--text3)" }}>
                {unfurlData.description}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mb-3 flex gap-2">
        <select
          value={newType}
          onChange={(e) => setNewType(e.target.value)}
          className="rounded-lg border px-3 py-2 text-sm"
          style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
        >
          <option value="link">Link</option>
          <option value="header">Header</option>
          <option value="countdown">Countdown</option>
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
          onClick={() => onAdd({ title: newTitle, url: newUrl, icon: newIcon, link_type: newType })}
          disabled={saving || !newTitle || (newType !== "header" && !newUrl)}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          style={{ background: "var(--accent)" }}
        >
          {saving ? "Adding..." : "Add"}
        </button>
        <button
          onClick={onCancel}
          className="rounded-lg border px-4 py-2 text-sm"
          style={{ borderColor: "var(--border)", color: "var(--text2)" }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}