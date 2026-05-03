"use client";

import { useState } from "react";
import { Mail, CheckCircle2 } from "lucide-react";

interface Props {
  profileId?: string;
  accent: string;
  slug?: string;
  decisionToken?: string;
}

export function EmailCollector({ accent, slug, decisionToken }: Props) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const trackUrl = slug ? `/api/track?u=${encodeURIComponent(slug)}` : "/api/track";
      const res = await fetch(trackUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_type: "email_collect", email, decision_token: decisionToken || undefined }),
      });
      if (res.ok) setSubmitted(true);
    } catch { /* network error — silent for visitor UX */ }
    setLoading(false);
  };

  if (submitted) {
    return (
      <div className="flex flex-col items-center justify-center animate-in fade-in duration-700">
        <div
          className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ background: "var(--theme-card)" }}
        >
          <CheckCircle2 className="h-7 w-7 text-green-400" strokeWidth={2} />
        </div>
        <h3 className="text-xl font-black">You're in.</h3>
        <p className="mt-1 text-sm" style={{ color: "color-mix(in srgb, var(--theme-text) 55%, transparent)" }}>
          We'll keep you updated.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[320px]">
      <h3 className="text-2xl font-black tracking-tighter">Stay Synchronized.</h3>
      <p className="mt-3 text-sm font-medium" style={{ color: "color-mix(in srgb, var(--theme-text) 55%, transparent)" }}>
        Join the elite updates.
      </p>
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-3">
        <div className="relative group">
          <Mail
            className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors"
            style={{ color: "color-mix(in srgb, var(--theme-text) 40%, transparent)" }}
          />
          <input
            type="email"
            placeholder="you@studio.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-xl py-4 pl-12 pr-5 text-xs font-bold outline-none transition-all"
            style={{
              background: "var(--theme-card)",
              border: "1px solid var(--theme-border)",
              color: "var(--theme-text)",
            }}
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl py-4 text-[10px] font-black uppercase tracking-[0.3em] transition-all hover:opacity-90 active:scale-[0.98]"
          style={{ background: accent, color: "#fff" }}
        >
          {loading ? "..." : "Join Studio"}
        </button>
      </form>
    </div>
  );
}
