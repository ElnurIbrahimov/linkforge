import { getAuthProfile } from "@/lib/supabase/auth";
import { EmptyState } from "@/components/ui/EmptyState";

export default async function EmailsPage() {
  const { supabase, profile } = await getAuthProfile();

  const { data: emails } = await supabase
    .from("collected_emails")
    .select("*")
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false });

  const total = emails?.length ?? 0;
  const verified = emails?.filter(e => e.verified).length ?? 0;

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="mb-1 text-2xl font-bold tracking-tight">Collected Emails</h1>
          <p className="text-[13px]" style={{ color: "var(--text3)" }}>
            {total} total · {verified} verified
          </p>
        </div>
        <a
          href="/api/emails/export"
          className="rounded-lg border px-[18px] py-2.5 text-[13px] font-semibold transition-colors hover:border-[var(--text3)]"
          style={{ borderColor: "var(--border)", color: "var(--text2)" }}
        >
          📥 Export CSV
        </a>
      </div>

      {total === 0 ? (
        <EmptyState
          type="emails"
          title="No emails collected yet"
          description="Enable email collection in Settings to start collecting visitor emails"
        />
      ) : (
        <div className="rounded-xl border" style={{ borderColor: "var(--border)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "var(--bg2)" }}>
                <th className="text-left px-4 py-3 font-semibold" style={{ color: "var(--text3)" }}>Email</th>
                <th className="text-left px-4 py-3 font-semibold" style={{ color: "var(--text3)" }}>Status</th>
                <th className="text-left px-4 py-3 font-semibold" style={{ color: "var(--text3)" }}>Collected</th>
              </tr>
            </thead>
            <tbody>
              {emails?.map(email => (
                <tr key={email.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                  <td className="px-4 py-3 font-mono text-xs">{email.email}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${email.verified ? "" : ""}`}
                      style={{ background: email.verified ? "rgba(34,197,94,0.15)" : "rgba(251,191,36,0.15)", color: email.verified ? "var(--green)" : "#fbbf24" }}>
                      {email.verified ? "✓ Verified" : "Pending"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: "var(--text3)" }}>
                    {new Date(email.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}