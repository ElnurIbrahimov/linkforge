"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type Step = "checking" | "schema" | "account" | "profile" | "links";

export function SetupWizard() {
  const [step, setStep] = useState<Step>("checking");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [schemaMessage, setSchemaMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [migrationSql, setMigrationSql] = useState("");

  const router = useRouter();
  const supabase = createClient();

  // Check database readiness on mount
  useEffect(() => {
    fetch("/api/setup/check")
      .then((r) => r.json())
      .then((data) => {
        if (data.ready) {
          if (data.hasProfile) {
            router.push("/admin");
          } else {
            setStep("account");
          }
        } else {
          setSchemaMessage(data.message || "Database setup required");
          fetch("/setup/migration.sql")
            .then((r) => r.text())
            .then((sql) => setMigrationSql(sql))
            .catch(() => { /* migration SQL fetch is non-critical in production */ });
          setStep("schema");
        }
      })
      .catch(() => {
        console.warn("Setup check failed, falling back to account step");
        setStep("account");
      });
  }, []);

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

    // Password validation
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      setLoading(false);
      return;
    }
    if (!/[A-Z]/.test(password)) {
      setError("Password must contain an uppercase letter");
      setLoading(false);
      return;
    }
    if (!/[0-9]/.test(password)) {
      setError("Password must contain a number");
      setLoading(false);
      return;
    }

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

  const stepNumber = step === "checking" ? 0 : step === "schema" ? 0 : step === "account" ? 1 : step === "profile" ? 2 : 3;

  // Loading/checking state
  if (step === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: "var(--bg)" }}>
        <div className="text-center">
          <div
            className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl text-lg font-extrabold text-white animate-pulse"
            style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
          >
            LF
          </div>
          <p className="text-sm" style={{ color: "var(--text3)" }}>Checking setup...</p>
        </div>
      </div>
    );
  }

  // Schema setup required
  if (step === "schema") {
    // SQL available at /setup/migration.sql (combined migration file)
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: "var(--bg)" }}>
        <div className="w-full max-w-lg px-6 py-12">
          <div className="mb-8 text-center">
            <div
              className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl text-lg font-extrabold text-white"
              style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
            >
              LF
            </div>
            <h1 className="text-2xl font-bold tracking-tight">One more step</h1>
            <p className="mt-1 text-sm" style={{ color: "var(--text3)" }}>
              {schemaMessage}
            </p>
          </div>

          <div className="rounded-xl border p-6" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
            <h3 className="mb-3 text-[15px] font-semibold">Set up your database</h3>
            <ol className="space-y-3 text-sm" style={{ color: "var(--text2)" }}>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold" style={{ background: "var(--accent)", color: "#fff" }}>1</span>
                <span>Open your <a href="https://supabase.com/dashboard" target="_blank" className="underline hover:text-white">Supabase Dashboard</a></span>
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold" style={{ background: "var(--accent)", color: "#fff" }}>2</span>
                <span>Go to <strong>SQL Editor</strong> in the left sidebar</span>
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold" style={{ background: "var(--accent)", color: "#fff" }}>3</span>
                <span>Paste the SQL below and click <strong>Run</strong></span>
              </li>
            </ol>

            <div className="mt-4 relative">
              <pre className="max-h-48 overflow-auto rounded-lg p-4 text-[11px] font-mono leading-relaxed scrollbar-thin" style={{ background: "var(--bg)", color: "var(--text3)" }}>
                {migrationSql || "-- Loading SQL..."}
              </pre>
              <button
                onClick={() => {
                  if (migrationSql) {
                    navigator.clipboard.writeText(migrationSql);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  } else {
                    fetch("/setup/migration.sql").then(r => r.text()).then(sql => {
                      setMigrationSql(sql);
                      navigator.clipboard.writeText(sql);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }).catch(() => {
                      console.warn("Clipboard write failed");
                      setCopied(false);
                    });
                  }
                }}
                className="absolute right-2 top-2 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all"
                style={{ background: "var(--bg3)", color: copied ? "var(--green)" : "var(--text3)" }}
              >
                {copied ? "Copied!" : "Copy Full SQL"}
              </button>
            </div>

            <button
              onClick={() => {
                setStep("checking");
                // Re-check after a short delay
                setTimeout(() => {
                  fetch("/api/setup/check")
                    .then(r => r.json())
                    .then(data => {
                      if (data.ready) {
                        setStep("account");
                      } else {
                        setSchemaMessage(data.message || "Tables still not found. Make sure you ran the SQL.");
                        setStep("schema");
                      }
                    })
                    .catch(() => {
                      console.warn("Schema check RPC failed, showing schema step");
                      setStep("schema");
                    });
                }, 500);
              }}
              className="mt-4 w-full rounded-lg py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110"
              style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
            >
              I ran the SQL — Continue
            </button>
          </div>
        </div>
      </div>
    );
  }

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
                minLength={8}
                className="w-full rounded-lg border px-3 py-2.5 text-sm"
                style={{ background: "var(--bg2)", borderColor: "var(--border)", color: "var(--text)" }}
                placeholder="Min 8 characters"
              />
              <p className="mt-1 text-[10px]" style={{ color: "var(--text3)" }}>
                Min 8 characters, one uppercase, one number
              </p>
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
