"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";

interface Props {
  linkCount: number;
  socialCount: number;
  hasSeo: boolean;
  hasCustomAppearance: boolean;
}

const DISMISS_KEY = "linkforge-onboarding-dismissed-v1";

export function OnboardingChecklist({
  linkCount,
  socialCount,
  hasSeo,
  hasCustomAppearance,
}: Props) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(window.localStorage.getItem(DISMISS_KEY) === "true");
  }, []);

  const steps = useMemo(() => ([
    {
      label: "Add at least 3 links",
      description: "A fuller page performs better than a single destination.",
      done: linkCount >= 3,
      href: "/admin/links",
      cta: "Edit links",
    },
    {
      label: "Connect a social account",
      description: "Give visitors another way to follow and verify you.",
      done: socialCount > 0,
      href: "/admin/socials",
      cta: "Add socials",
    },
    {
      label: "Customize the look",
      description: "Theme, font, and button styling make the page feel intentional.",
      done: hasCustomAppearance,
      href: "/admin/appearance",
      cta: "Customize",
    },
    {
      label: "Set SEO metadata",
      description: "Improve search/share previews before you start sending traffic.",
      done: hasSeo,
      href: "/admin/settings",
      cta: "Open settings",
    },
  ]), [hasCustomAppearance, hasSeo, linkCount, socialCount]);

  const completed = steps.filter((step) => step.done).length;

  if (dismissed || completed === steps.length) {
    return null;
  }

  return (
    <div className="mb-8 rounded-2xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: "var(--accent)" }}>
            First-Time Setup
          </div>
          <h2 className="mt-1 text-xl font-black tracking-tight">Finish the essentials</h2>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--text3)" }}>
            {completed}/4 completed. These are the highest-impact setup steps before you send people to your page.
          </p>
        </div>
        <button
          onClick={() => {
            window.localStorage.setItem(DISMISS_KEY, "true");
            setDismissed(true);
          }}
          className="rounded-lg border px-3 py-2 text-[11px] font-bold uppercase tracking-wider"
          style={{ borderColor: "var(--border)", color: "var(--text3)" }}
        >
          Dismiss
        </button>
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        {steps.map((step) => (
          <div
            key={step.label}
            className="rounded-xl border p-4"
            style={{
              background: step.done ? "color-mix(in srgb, var(--accent) 7%, var(--bg2))" : "var(--bg)",
              borderColor: step.done ? "color-mix(in srgb, var(--accent) 30%, var(--border))" : "var(--border)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-bold">{step.label}</div>
                <p className="mt-1 text-[12px] leading-relaxed" style={{ color: "var(--text3)" }}>
                  {step.description}
                </p>
              </div>
              <div
                className="flex h-7 min-w-7 items-center justify-center rounded-full"
                style={{
                  background: step.done ? "color-mix(in srgb, var(--green) 15%, transparent)" : "var(--bg3)",
                }}
              >
                {step.done ? (
                  <CheckCircle2 className="h-4 w-4" style={{ color: "var(--green)" }} strokeWidth={2.5} />
                ) : (
                  <Circle className="h-4 w-4" style={{ color: "var(--text3)" }} strokeWidth={1.5} />
                )}
              </div>
            </div>

            {!step.done && (
              <Link
                href={step.href}
                className="mt-4 inline-flex items-center gap-2 text-[12px] font-bold"
                style={{ color: "var(--accent)" }}
              >
                {step.cta}
                <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
