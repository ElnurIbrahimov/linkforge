"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PhonePreview } from "@/components/PhonePreview";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { Profile, Link, SocialLink } from "@/lib/types";

interface Props {
  profile: Profile;
  links: Link[];
  socialLinks: SocialLink[];
  children: React.ReactNode;
}

export function AdminShell({ profile, links, socialLinks, children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const showShellPreview = pathname !== "/admin/appearance";

  return (
    <div className="flex h-screen overflow-hidden text-sm selection:bg-[var(--accent)]/30" style={{ background: "var(--bg)" }}>
      {/* Background Decor */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-20">
        <div className="absolute -left-[10%] -top-[10%] h-[40%] w-[40%] rounded-full bg-[var(--accent)]/20 blur-[120px]" />
        <div className="absolute -bottom-[10%] -right-[10%] h-[40%] w-[40%] rounded-full bg-fuchsia-500/10 blur-[120px]" />
      </div>

      {/* Mobile header */}
      <div
        className="fixed left-0 right-0 top-0 z-40 flex h-[64px] items-center justify-between border-b px-6 lg:hidden"
        style={{ background: "rgba(9,9,11,0.8)", borderColor: "var(--border)", backdropFilter: "blur(12px)" }}
      >
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-xl transition-active active:scale-95"
          style={{ color: "var(--text)" }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" x2="20" y1="12" y2="12" /><line x1="4" x2="20" y1="6" y2="6" /><line x1="4" x2="20" y1="18" y2="18" />
          </svg>
        </button>
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg font-black text-white flex items-center justify-center text-[10px]" style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}>LF</div>
          <span className="text-base font-black tracking-tight">LinkForge</span>
        </div>
        <div
          className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-black shadow-lg"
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

      <main className="relative flex flex-1 overflow-hidden">
        {/* Main Content Area */}
        <div className="relative flex-1 overflow-y-auto pt-[64px] lg:pt-0 scrollbar-thin">
          {/* Subtle Glow Background for Main Content */}
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute left-[20%] top-[10%] h-[500px] w-[500px] rounded-full bg-[var(--accent)]/[0.03] blur-[120px]" />
            <div className="absolute right-[10%] bottom-[10%] h-[400px] w-[400px] rounded-full bg-fuchsia-500/[0.02] blur-[100px]" />
          </div>
          
          <div className="mx-auto max-w-[840px] px-6 pb-24 pt-10 sm:px-10 lg:pt-14">
            <ErrorBoundary>
              {children}
            </ErrorBoundary>
          </div>
        </div>

        {/* Preview Sidebar */}
        {showShellPreview && (
          <div
            className="relative hidden min-w-[380px] items-center justify-center border-l px-8 py-12 min-[1100px]:flex"
            style={{ background: "rgba(24,24,27,0.4)", borderColor: "var(--border)", backdropFilter: "blur(8px)" }}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[var(--accent)]/5 to-transparent opacity-30" />
            <div className="relative z-10 w-full max-w-[320px]">
               <div className="mb-6 text-center">
                  <span className="rounded-full bg-[var(--accent)]/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-[var(--accent)]">Live Preview</span>
               </div>
               <PhonePreview
                 profile={profile}
                 links={links}
                 socialLinks={socialLinks}
               />
               <p className="mt-8 text-center text-[11px] font-bold uppercase tracking-[0.2em] opacity-30">
                 Scan to view on mobile
               </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
