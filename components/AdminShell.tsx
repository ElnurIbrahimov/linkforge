"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { AdminSidebar } from "@/components/AdminSidebar";
import { PhonePreview } from "@/components/PhonePreview";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { Profile, Link, SocialLink } from "@/lib/types";
import { Menu } from "lucide-react";
import { motion } from "framer-motion";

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
    <div className="flex h-screen overflow-hidden text-sm bg-background text-foreground selection:bg-primary/30">
      {/* Background Decor */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-20">
        <div className="absolute -left-[10%] -top-[10%] h-[40%] w-[40%] rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute -bottom-[10%] -right-[10%] h-[40%] w-[40%] rounded-full bg-fuchsia-500/10 blur-[120px]" />
      </div>

      {/* Mobile header */}
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="fixed left-0 right-0 top-0 z-40 flex h-[64px] items-center justify-between border-b border-border bg-background/80 px-6 backdrop-blur-md lg:hidden"
      >
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/50 text-xl transition-all active:scale-95 hover:bg-muted text-foreground"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-fuchsia-600 text-[10px] font-black text-primary-foreground shadow-sm shadow-primary/20">
            LF
          </div>
          <span className="text-base font-black tracking-tight">LinkForge</span>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-fuchsia-600 text-xs font-black text-primary-foreground shadow-lg shadow-primary/20">
          {profile.display_name.charAt(0).toUpperCase()}
        </div>
      </motion.div>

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
            <div className="absolute left-[20%] top-[10%] h-[500px] w-[500px] rounded-full bg-primary/[0.03] blur-[120px]" />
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
          <div className="relative hidden min-w-[380px] items-center justify-center border-l border-border bg-card/40 px-8 py-12 backdrop-blur-md min-[1100px]:flex">
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent opacity-30" />
            <div className="relative z-10 w-full max-w-[320px]">
               <div className="mb-6 text-center">
                  <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-primary">
                    Live Preview
                  </span>
               </div>
               <PhonePreview
                 profile={profile}
                 links={links}
                 socialLinks={socialLinks}
               />
               <p className="mt-8 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground opacity-60">
                 Scan to view on mobile
               </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
