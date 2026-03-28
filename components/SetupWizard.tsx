"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type Step = "account" | "profile" | "links";

export function SetupWizard() {
  const [step, setStep] = useState<Step>("account");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const supabase = createClient();

  // Account
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Profile
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");

  // Links
  const [links, setLinks] = useState([
    { title: "", url: "", icon: "🔗" },
  ]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    if (!data.session) {
      setError("Check your email to confirm your account, then sign in at /login");
      setLoading(false);
      return;
    }

    setStep("profile");
    setLoading(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Not authenticated");
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("profiles").insert({
      user_id: user.id,
      display_name: displayName,
      bio: bio || null,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    setStep("links");
    setLoading(false);
  };

  const handleSaveLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Not authenticated");
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!profile) {
      setError("Profile not found");
      setLoading(false);
      return;
    }

    const validLinks = links.filter((l) => l.title && l.url);
    if (validLinks.length > 0) {
      const { error: insertError } = await supabase.from("links").insert(
        validLinks.map((l, i) => ({
          profile_id: profile.id,
          title: l.title,
          url: l.url,
          icon: l.icon,
          sort_order: i,
        }))
      );
      if (insertError) {
        setError(insertError.message);
        setLoading(false);
        return;
      }
    }

    router.push("/admin");
    router.refresh();
  };

  const addLink = () => {
    setLinks([...links, { title: "", url: "", icon: "🔗" }]);
  };

  const updateLink = (index: number, field: string, value: string) => {
    const updated = [...links];
    updated[index] = { ...updated[index], [field]: value };
    setLinks(updated);
  };

  const removeLink = (index: number) => {
    if (links.length <= 1) return;
    setLinks(links.filter((_, i) => i !== index));
  };

  const stepNumber = step === "account" ? 1 : step === "profile" ? 2 : 3;

  return (
    <div className="flex min-h-screen items-center justify-center" style={{ background: "var(--bg)" }}>
      <div className="w-full max-w-lg px-6 py-12">
        {/* Brand */}
        <div className="mb-8 text-center">
          <div
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl text-lg font-extrabold text-white"
            style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
          >
            LF
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Set up LinkForge</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text3)" }}>
            Step {stepNumber} of 3 — {step === "account" ? "Create your account" : step === "profile" ? "Set up your profile" : "Add your links"}
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-8 flex gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className="h-1 flex-1 rounded-full"
              style={{
                background: s <= stepNumber ? "var(--accent)" : "var(--bg3)",
                transition: "background 0.3s",
              }}
            />
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-lg border px-4 py-3 text-sm" style={{ borderColor: "var(--red)", color: "var(--red)", background: "rgba(248,113,113,0.1)" }}>
            {error}
          </div>
        )}

        {/* Step 1: Account */}
        {step === "account" && (
          <form onSubmit={handleCreateAccount} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border px-3 py-2.5 text-sm"
                style={{ background: "var(--bg2)", borderColor: "var(--border)", color: "var(--text)" }}
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="w-full rounded-lg border px-3 py-2.5 text-sm"
                style={{ background: "var(--bg2)", borderColor: "var(--border)", color: "var(--text)" }}
                placeholder="Min 6 characters"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
              style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
            >
              {loading ? "Creating..." : "Create Account →"}
            </button>
          </form>
        )}

        {/* Step 2: Profile */}
        {step === "profile" && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="w-full rounded-lg border px-3 py-2.5 text-sm"
                style={{ background: "var(--bg2)", borderColor: "var(--border)", color: "var(--text)" }}
                placeholder="Sarah Chen"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
                Bio (optional)
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-lg border px-3 py-2.5 text-sm"
                style={{ background: "var(--bg2)", borderColor: "var(--border)", color: "var(--text)" }}
                placeholder="UI Designer & Creator"
                rows={2}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
              style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
            >
              {loading ? "Saving..." : "Continue →"}
            </button>
          </form>
        )}

        {/* Step 3: Links */}
        {step === "links" && (
          <form onSubmit={handleSaveLinks} className="space-y-4">
            {links.map((link, index) => (
              <div
                key={index}
                className="rounded-lg border p-4"
                style={{ background: "var(--bg2)", borderColor: "var(--border)" }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold" style={{ color: "var(--text3)" }}>
                    Link {index + 1}
                  </span>
                  {links.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLink(index)}
                      className="text-xs"
                      style={{ color: "var(--red)" }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Link title"
                  value={link.title}
                  onChange={(e) => updateLink(index, "title", e.target.value)}
                  className="mb-2 w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
                />
                <input
                  type="url"
                  placeholder="https://..."
                  value={link.url}
                  onChange={(e) => updateLink(index, "url", e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
                />
              </div>
            ))}

            <button
              type="button"
              onClick={addLink}
              className="w-full rounded-lg border-2 border-dashed py-3 text-sm transition-colors"
              style={{ borderColor: "var(--border)", color: "var(--text3)" }}
            >
              + Add another link
            </button>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
              style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
            >
              {loading ? "Finishing..." : "Finish Setup ✓"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
