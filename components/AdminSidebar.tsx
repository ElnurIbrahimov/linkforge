"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const nav = [
  { href: "/admin", label: "Dashboard", icon: "📊" },
  { href: "/admin/links", label: "Links", icon: "🔗" },
  { href: "/admin/socials", label: "Socials", icon: "🌐" },
  { href: "/admin/appearance", label: "Appearance", icon: "🎨" },
  { href: "/admin/analytics", label: "Analytics", icon: "📈" },
  { href: "/admin/settings", label: "Settings", icon: "⚙️" },
];

interface Props {
  displayName: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({ displayName, mobileOpen, onCloseMobile }: Props) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed left-0 top-0 z-50 flex h-full w-[220px] min-w-[220px] flex-col border-r transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ background: "var(--bg2)", borderColor: "var(--border)" }}
      >
        {/* Brand */}
        <div className="flex items-center gap-2.5 border-b px-4 py-5" style={{ borderColor: "var(--border)" }}>
          <div
            className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] text-[15px] font-extrabold text-white"
            style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
          >
            LF
          </div>
          <div>
            <div className="text-[17px] font-bold tracking-tight">LinkForge</div>
            <div className="text-[10px] uppercase tracking-[1.5px]" style={{ color: "var(--text3)" }}>
              Self-Hosted
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex flex-1 flex-col gap-0.5 p-2">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-all duration-150 ${
                isActive(item.href)
                  ? "text-[var(--accent)]"
                  : "text-[var(--text2)] hover:bg-[var(--bg3)] hover:text-[var(--text)]"
              }`}
              style={isActive(item.href) ? { background: "rgba(167,139,250,0.12)" } : {}}
            >
              <span className="w-[22px] text-center text-base">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        {/* User */}
        <div className="border-t p-3" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-2.5 rounded-lg p-2" style={{ background: "var(--bg3)" }}>
            <div
              className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-xs font-bold"
              style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
            >
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold">{displayName}</div>
              <div className="truncate text-[10px] font-mono" style={{ color: "var(--accent)" }}>linkforge.app</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-2 w-full rounded-lg px-3 py-1.5 text-left text-xs hover:text-[var(--text)] hover:bg-[var(--bg3)] rounded-lg transition-all"
            style={{ color: "var(--text3)" }}
          >
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
