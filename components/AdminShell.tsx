"use client";

import { useState } from "react";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PhonePreview } from "@/components/PhonePreview";
import type { Profile, Link, SocialLink } from "@/lib/types";

interface Props {
  profile: Profile;
  links: Link[];
  socialLinks: SocialLink[];
  children: React.ReactNode;
}

export function AdminShell({ profile, links, socialLinks, children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden text-sm" style={{ background: "var(--bg)" }}>
      {/* Mobile header */}
      <div
        className="fixed left-0 right-0 top-0 z-30 flex h-[54px] items-center justify-between border-b px-4 lg:hidden"
        style={{ background: "var(--bg2)", borderColor: "var(--border)" }}
      >
        <button
          onClick={() => setMobileOpen(true)}
          className="text-[22px]"
          style={{ color: "var(--text)" }}
        >
          ☰
        </button>
        <span className="text-[15px] font-bold">LinkForge</span>
        <div
          className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold"
          style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
        >
          {profile.display_name.charAt(0).toUpperCase()}
        </div>
      </div>

      <AdminSidebar
        displayName={profile.display_name}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Main content */}
        <div className="flex-1 overflow-y-auto pt-[54px] lg:pt-0">
          <div className="mx-auto max-w-[780px] px-7 pb-20 pt-8 max-lg:px-4">
            {children}
          </div>
        </div>

        {/* Preview panel */}
        <div
          className="hidden min-w-[340px] items-center justify-center border-l p-6 min-[1100px]:flex"
          style={{ background: "var(--bg2)", borderColor: "var(--border)" }}
        >
          <PhonePreview
            profile={profile}
            links={links}
            socialLinks={socialLinks}
          />
        </div>
      </div>
    </div>
  );
}
