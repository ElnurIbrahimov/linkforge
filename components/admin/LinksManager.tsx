"use client";

import { useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import type { Link } from "@/lib/types";
import { LinkItem } from "./LinkItem";
import { AddLinkForm } from "./AddLinkForm";
import { EmptyState } from "@/components/ui/EmptyState";

interface Props {
  profileId: string;
  initialLinks: Link[];
  clickCounts: Record<string, number>;
}

export function LinksManager({ profileId, initialLinks, clickCounts }: Props) {
  const [links, setLinks] = useState<Link[]>(initialLinks);
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [savingAdd, setSavingAdd] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      const items = [...links];
      const [dragged] = items.splice(fromIndex, 1);
      items.splice(toIndex, 0, dragged);
      const ordered = items.map((l, i) => ({ ...l, sort_order: i }));
      setLinks(ordered);
      fetch("/api/links/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link_ids: ordered.map((l) => l.id) }),
      }).catch(() => {
        console.warn("Failed to reorder links, reverting");
        setLinks(links);
      });
      router.refresh();
    },
    [links, router]
  );

  const toggleLink = async (id: string) => {
    const link = links.find((l) => l.id === id);
    if (!link) return;
    const updated = !link.enabled;
    const prev = links;
    setLinks(links.map((l) => (l.id === id ? { ...l, enabled: updated } : l)));
    const res = await fetch(`/api/links/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: updated }),
    });
    if (!res.ok) setLinks(prev);
    router.refresh();
  };

  const addLink = async (data: { title: string; url: string; icon: string; link_type: string }) => {
    setSavingAdd(true);
    const { data: inserted } = await supabase
      .from("links")
      .insert({
        profile_id: profileId,
        title: data.title,
        url: data.link_type === "header" ? "#" : data.url,
        icon: data.icon,
        link_type: data.link_type,
        sort_order: links.length,
      })
      .select()
      .single();

    if (inserted) {
      setLinks([...links, inserted]);
      setAdding(false);
      router.refresh();
    }
    setSavingAdd(false);
  };

  const deleteLink = async (id: string) => {
    const prev = links;
    setLinks(links.filter((l) => l.id !== id));
    const res = await fetch(`/api/links/${id}`, { method: "DELETE" });
    if (!res.ok) setLinks(prev);
    router.refresh();
  };

  const setLinkField = (id: string, field: string, value: string) => {
    setLinks(links.map((l) => (l.id === id ? { ...l, [field]: value } : l)));
  };

  const persistLink = async (id: string, field: string, value: string) => {
    await fetch(`/api/links/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
    router.refresh();
  };

  const debouncedPersistLink = useCallback(
    (id: string, field: string, value: string) => {
      setTimeout(async () => {
        await fetch(`/api/links/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ [field]: value }),
        });
        router.refresh();
      }, 500);
    },
    [router]
  );

  return (
    <>
      {links.length >= 150 && (
        <div className="mb-4 rounded-xl border p-3 text-[13px]" style={{ borderColor: "var(--accent)", background: "var(--accent)10", color: "var(--accent)" }}>
          {links.length >= 200 ? "Link limit reached (200). Remove links to add more." : `You have ${links.length}/200 links. Consider removing unused links.`}
        </div>
      )}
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

      {adding && (
        <AddLinkForm
          onAdd={addLink}
          onCancel={() => setAdding(false)}
          saving={savingAdd}
        />
      )}

      {links.length === 0 && !adding && (
        <EmptyState
          type="links"
          title="No links yet"
          description="Add your first link to get started"
          action={{ label: "+ Add Your First Link", onClick: () => setAdding(true) }}
        />
      )}

      {links.map((link, index) => (
        <LinkItem
          key={link.id}
          link={link}
          index={index}
          editing={editing}
          clickCount={clickCounts[link.id] || 0}
          onEdit={setEditing}
          onToggle={toggleLink}
          onDelete={deleteLink}
          onFieldChange={setLinkField}
          onPersist={persistLink}
          onDebouncedPersist={debouncedPersistLink}
          onReorder={handleReorder}
        />
      ))}

      {!adding && links.length > 0 && (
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
