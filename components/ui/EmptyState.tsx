"use client";

import { LucideIcon, Link2, Share2, BarChart3, Mail } from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  links: Link2,
  socials: Share2,
  analytics: BarChart3,
  emails: Mail,
};

interface Props {
  type: "links" | "socials" | "analytics" | "emails";
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({ type, title, description, action }: Props) {
  const Icon = ICON_MAP[type] || Link2;

  return (
    <div
      className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-16 text-center"
      style={{ borderColor: "var(--border)" }}
    >
      <div
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
        style={{ background: "var(--bg3)" }}
      >
        <Icon className="h-7 w-7" strokeWidth={1.5} style={{ color: "var(--text3)" }} />
      </div>
      <h3 className="mb-1 text-lg font-bold">{title}</h3>
      <p className="mb-4 max-w-[280px] text-sm" style={{ color: "var(--text3)" }}>
        {description}
      </p>
      {action && (
        <button
          onClick={action.onClick}
          className="rounded-lg px-5 py-2.5 text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}