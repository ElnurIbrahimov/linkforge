"use client";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PublicPage } from "@/components/PublicPage";
import type { Profile, Link, SocialLink } from "@/lib/types";

interface Props {
  profile: Profile;
  links: Link[];
  socialLinks: SocialLink[];
  slug: string;
  smartOrderingActive: boolean;
  segmentKey: string | null;
  decisionToken?: string;
  clickTokens?: Map<string, string>;
}

export function PublicPageShell({ profile, links, socialLinks, slug, smartOrderingActive, segmentKey, decisionToken, clickTokens }: Props) {
  return (
    <ErrorBoundary
      fallback={
        <div className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center">
          <div className="mb-4 text-4xl">⚡</div>
          <h1 className="mb-2 text-xl font-bold text-white">This page is offline</h1>
          <p className="max-w-sm text-sm text-zinc-400">
            {profile.display_name}&apos;s link page encountered an error. Please try again later.
          </p>
        </div>
      }
    >
      <PublicPage
        profile={profile}
        links={links}
        socialLinks={socialLinks}
        slug={slug}
        smartOrderingActive={smartOrderingActive}
        segmentKey={segmentKey}
        profileId={profile.id}
        decisionToken={decisionToken}
        clickTokens={clickTokens}
      />
    </ErrorBoundary>
  );
}
