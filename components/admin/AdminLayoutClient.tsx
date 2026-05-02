"use client";

import { useRouter } from "next/navigation";
import { KeyboardShortcutsProvider } from "@/contexts/KeyboardShortcutsContext";
import { AdminShell } from "@/components/AdminShell";
import type { Profile, Link, SocialLink } from "@/lib/types";

interface Props {
  profile: Profile;
  links: Link[];
  socialLinks: SocialLink[];
  children: React.ReactNode;
}

export function AdminLayoutClient({ profile, links, socialLinks, children }: Props) {
  const router = useRouter();

  const handleNewLink = () => {
    router.push("/admin/links?new=true");
  };

  const handleEditSelected = () => {
    const firstEditBtn = document.querySelector('[data-edit-link]') as HTMLButtonElement;
    if (firstEditBtn) {
      firstEditBtn.click();
    }
  };

  const handleSearchFocus = () => {
    const searchInput = document.querySelector('[data-search-input]') as HTMLInputElement;
    if (searchInput) {
      searchInput.focus();
    }
  };

  return (
    <KeyboardShortcutsProvider
      onNewLink={handleNewLink}
      onEditSelected={handleEditSelected}
      onSearchFocus={handleSearchFocus}
    >
      <AdminShell
        profile={profile}
        links={links}
        socialLinks={socialLinks}
      >
        {children}
      </AdminShell>
    </KeyboardShortcutsProvider>
  );
}