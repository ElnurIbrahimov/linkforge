import { useState, useEffect } from "react";

const THEMES = [
  { id: "midnight", name: "Midnight", bg: "linear-gradient(145deg, #0f0c29, #302b63, #24243e)", text: "#fff", card: "rgba(255,255,255,0.08)", accent: "#a78bfa", border: "rgba(255,255,255,0.1)" },
  { id: "sunrise", name: "Sunrise", bg: "linear-gradient(145deg, #ff9a9e, #fecfef, #fdfbfb)", text: "#2d1b36", card: "rgba(255,255,255,0.6)", accent: "#e84393", border: "rgba(0,0,0,0.06)" },
  { id: "ocean", name: "Ocean", bg: "linear-gradient(145deg, #0c3547, #134e5e, #1a6b7a)", text: "#e0f7fa", card: "rgba(255,255,255,0.07)", accent: "#00e5ff", border: "rgba(255,255,255,0.08)" },
  { id: "forest", name: "Forest", bg: "linear-gradient(145deg, #0b3d0b, #1a5e1a, #2d7a2d)", text: "#e8f5e9", card: "rgba(255,255,255,0.08)", accent: "#69f0ae", border: "rgba(255,255,255,0.1)" },
  { id: "noir", name: "Noir", bg: "#0a0a0a", text: "#fafafa", card: "rgba(255,255,255,0.05)", accent: "#fafafa", border: "rgba(255,255,255,0.08)" },
  { id: "cream", name: "Cream", bg: "#faf8f0", text: "#1a1a1a", card: "rgba(0,0,0,0.03)", accent: "#c0392b", border: "rgba(0,0,0,0.08)" },
];

const DEMO_LINKS = [
  { id: 1, title: "My Portfolio Website", url: "https://sarahdesign.co", icon: "🌐", clicks: 1847, enabled: true },
  { id: 2, title: "Book a Free Consultation", url: "https://cal.com/sarah", icon: "📅", clicks: 923, enabled: true },
  { id: 3, title: "Download My UI Kit (Free)", url: "https://gumroad.com/sarah-ui-kit", icon: "🎨", clicks: 3241, enabled: true },
  { id: 4, title: "Follow me on Twitter/X", url: "https://x.com/sarahdesigns", icon: "𝕏", clicks: 2105, enabled: true },
  { id: 5, title: "Watch My YouTube Tutorials", url: "https://youtube.com/@sarahdesigns", icon: "▶️", clicks: 1567, enabled: true },
  { id: 6, title: "Join My Discord Community", url: "https://discord.gg/sarah", icon: "💬", clicks: 892, enabled: true },
  { id: 7, title: "Sponsor My Work", url: "https://github.com/sponsors/sarah", icon: "💖", clicks: 341, enabled: false },
];

const ANALYTICS = {
  totalViews: 28493,
  totalClicks: 10916,
  ctr: 38.3,
  topCountries: [
    { name: "United States", pct: 34, flag: "🇺🇸" },
    { name: "United Kingdom", pct: 18, flag: "🇬🇧" },
    { name: "Germany", pct: 12, flag: "🇩🇪" },
    { name: "Canada", pct: 9, flag: "🇨🇦" },
    { name: "India", pct: 8, flag: "🇮🇳" },
  ],
  daily: [420, 380, 510, 490, 620, 580, 710, 680, 820, 760, 890, 940, 1020, 980],
  devices: { desktop: 42, mobile: 51, tablet: 7 },
};

function PhonePreview({ links, theme, profile }) {
  const t = THEMES.find(th => th.id === theme) || THEMES[0];
  return (
    <div className="phone-frame">
      <div className="phone-notch" />
      <div className="phone-screen" style={{ background: t.bg, color: t.text }}>
        <div className="preview-content">
          <div className="preview-avatar" style={{ border: `3px solid ${t.accent}` }}>
            <span>S</span>
          </div>
          <h3 className="preview-name">{profile.name}</h3>
          <p className="preview-bio" style={{ opacity: 0.7 }}>{profile.bio}</p>
          <div className="preview-socials">
            {["𝕏", "📸", "▶️", "💼"].map((s, i) => (
              <span key={i} className="preview-social-icon" style={{ background: t.card, border: `1px solid ${t.border}` }}>{s}</span>
            ))}
          </div>
          <div className="preview-links">
            {links.filter(l => l.enabled).map(link => (
              <div key={link.id} className="preview-link" style={{
                background: t.card,
                border: `1px solid ${t.border}`,
                color: t.text,
              }}>
                <span className="preview-link-icon">{link.icon}</span>
                <span className="preview-link-title">{link.title}</span>
              </div>
            ))}
          </div>
          <div className="preview-footer" style={{ opacity: 0.3 }}>
            Powered by <strong>LinkForge</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniChart({ data, color, height = 50 }) {
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const w = 240, h = height;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * (h - 8) - 4}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height }}>
      <defs>
        <linearGradient id={`cg-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill={`url(#cg-${color.replace("#", "")})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function LinkForgeDemo() {
  const [view, setView] = useState("dashboard");
  const [theme, setTheme] = useState("midnight");
  const [links, setLinks] = useState(DEMO_LINKS);
  const [profile] = useState({ name: "Sarah Chen", bio: "UI Designer & Creator · Building beautiful things for the web" });
  const [dragId, setDragId] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  const toggleLink = (id) => {
    setLinks(links.map(l => l.id === id ? { ...l, enabled: !l.enabled } : l));
  };

  const nav = [
    { id: "dashboard", label: "Dashboard", icon: "📊" },
    { id: "links", label: "Links", icon: "🔗" },
    { id: "appearance", label: "Appearance", icon: "🎨" },
    { id: "analytics", label: "Analytics", icon: "📈" },
    { id: "settings", label: "Settings", icon: "⚙️" },
  ];

  return (
    <div className="lf-app">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }

        .lf-app {
          --bg: #09090b; --bg2: #18181b; --bg3: #27272a;
          --border: #3f3f46; --text: #fafafa; --text2: #a1a1aa; --text3: #71717a;
          --accent: #a78bfa; --accent2: #8b5cf6; --green: #34d399; --red: #f87171;
          font-family: 'Outfit', sans-serif;
          background: var(--bg); color: var(--text);
          display: flex; height: 100vh; overflow: hidden; font-size: 14px;
        }

        /* SIDEBAR */
        .lf-sidebar {
          width: 220px; min-width: 220px; background: var(--bg2);
          border-right: 1px solid var(--border);
          display: flex; flex-direction: column; z-index: 100;
        }
        .lf-brand {
          padding: 20px 16px; border-bottom: 1px solid var(--border);
          display: flex; align-items: center; gap: 10px;
        }
        .lf-brand-mark {
          width: 34px; height: 34px; border-radius: 10px;
          background: linear-gradient(135deg, var(--accent), #ec4899);
          display: flex; align-items: center; justify-content: center;
          font-weight: 800; font-size: 15px; color: #fff;
        }
        .lf-brand-name { font-weight: 700; font-size: 17px; letter-spacing: -0.5px; }
        .lf-brand-tag { font-size: 10px; color: var(--text3); text-transform: uppercase; letter-spacing: 1.5px; }

        .lf-nav { flex: 1; padding: 12px 8px; display: flex; flex-direction: column; gap: 2px; }
        .lf-nav-item {
          display: flex; align-items: center; gap: 10px; padding: 10px 12px;
          border-radius: 8px; border: none; background: none;
          color: var(--text2); font-family: inherit; font-size: 13.5px;
          font-weight: 500; cursor: pointer; transition: all 0.15s; text-align: left; width: 100%;
        }
        .lf-nav-item:hover { background: var(--bg3); color: var(--text); }
        .lf-nav-item.active { background: rgba(167,139,250,0.12); color: var(--accent); }
        .lf-nav-icon { font-size: 16px; width: 22px; text-align: center; }

        .lf-sidebar-foot {
          padding: 14px; border-top: 1px solid var(--border);
        }
        .lf-user {
          display: flex; align-items: center; gap: 10px; padding: 8px;
          border-radius: 8px; background: var(--bg3);
        }
        .lf-user-av {
          width: 30px; height: 30px; border-radius: 50%;
          background: linear-gradient(135deg, var(--accent), #ec4899);
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 12px;
        }
        .lf-user-name { font-size: 13px; font-weight: 600; }
        .lf-user-url { font-size: 10px; color: var(--accent); font-family: 'JetBrains Mono', monospace; }

        /* MOBILE */
        .lf-mobile-bar {
          display: none; position: fixed; top: 0; left: 0; right: 0; height: 54px;
          background: var(--bg2); border-bottom: 1px solid var(--border);
          align-items: center; justify-content: space-between; padding: 0 16px; z-index: 200;
        }
        .lf-mobile-btn { background: none; border: none; color: var(--text); font-size: 22px; cursor: pointer; }
        .lf-overlay { display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 99; }

        /* MAIN */
        .lf-main { flex: 1; display: flex; overflow: hidden; }
        .lf-content { flex: 1; overflow-y: auto; }
        .lf-page { max-width: 780px; margin: 0 auto; padding: 32px 28px 80px; }
        .lf-page-title { font-size: 24px; font-weight: 700; letter-spacing: -0.5px; margin-bottom: 4px; }
        .lf-page-sub { font-size: 13px; color: var(--text3); margin-bottom: 24px; }

        /* PREVIEW PANEL */
        .lf-preview-panel {
          width: 340px; min-width: 340px; border-left: 1px solid var(--border);
          background: var(--bg2); display: flex; align-items: center; justify-content: center;
          padding: 24px;
        }

        /* PHONE */
        .phone-frame {
          width: 272px; border-radius: 36px; overflow: hidden;
          background: #1a1a1a; padding: 8px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.5), inset 0 0 0 2px rgba(255,255,255,0.05);
        }
        .phone-notch {
          width: 100px; height: 24px; background: #1a1a1a; border-radius: 0 0 14px 14px;
          margin: 0 auto; position: relative; z-index: 2;
        }
        .phone-screen {
          border-radius: 28px; min-height: 520px; overflow-y: auto;
          position: relative; margin-top: -12px;
        }
        .preview-content { padding: 32px 18px 20px; display: flex; flex-direction: column; align-items: center; }
        .preview-avatar {
          width: 72px; height: 72px; border-radius: 50%;
          background: linear-gradient(135deg, #a78bfa, #ec4899);
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 24px; margin-bottom: 12px;
        }
        .preview-name { font-size: 17px; font-weight: 700; margin-bottom: 4px; font-family: 'Outfit', sans-serif; }
        .preview-bio { font-size: 12px; text-align: center; margin-bottom: 14px; line-height: 1.4; font-family: 'Outfit', sans-serif; }
        .preview-socials { display: flex; gap: 8px; margin-bottom: 18px; }
        .preview-social-icon {
          width: 34px; height: 34px; border-radius: 50%; display: flex;
          align-items: center; justify-content: center; font-size: 14px; cursor: pointer;
        }
        .preview-links { width: 100%; display: flex; flex-direction: column; gap: 8px; }
        .preview-link {
          display: flex; align-items: center; gap: 10px; padding: 12px 14px;
          border-radius: 12px; cursor: pointer; transition: transform 0.15s, opacity 0.15s;
          font-family: 'Outfit', sans-serif;
        }
        .preview-link:hover { transform: scale(1.02); opacity: 0.9; }
        .preview-link-icon { font-size: 16px; }
        .preview-link-title { font-size: 13px; font-weight: 500; }
        .preview-footer { font-size: 10px; margin-top: 24px; text-align: center; font-family: 'Outfit', sans-serif; }

        /* CARDS */
        .lf-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
        .lf-stat {
          background: var(--bg2); border: 1px solid var(--border); border-radius: 12px;
          padding: 18px;
        }
        .lf-stat-label { font-size: 11px; color: var(--text3); text-transform: uppercase; letter-spacing: 0.8px; }
        .lf-stat-val { font-size: 26px; font-weight: 700; letter-spacing: -1px; margin: 4px 0 2px; }
        .lf-stat-change { font-size: 11px; font-weight: 500; }
        .lf-stat-change.up { color: var(--green); }

        .lf-card {
          background: var(--bg2); border: 1px solid var(--border); border-radius: 12px;
          padding: 20px; margin-bottom: 16px;
        }
        .lf-card-title { font-size: 15px; font-weight: 600; margin-bottom: 14px; }

        /* LINKS LIST */
        .lf-link-item {
          display: flex; align-items: center; gap: 12px; padding: 14px;
          background: var(--bg3); border-radius: 10px; margin-bottom: 8px;
          border: 1px solid transparent; transition: border-color 0.15s;
        }
        .lf-link-item:hover { border-color: var(--border); }
        .lf-link-drag { cursor: grab; color: var(--text3); font-size: 16px; user-select: none; }
        .lf-link-icon { font-size: 20px; width: 28px; text-align: center; }
        .lf-link-info { flex: 1; min-width: 0; }
        .lf-link-title { font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lf-link-url { font-size: 11px; color: var(--text3); font-family: 'JetBrains Mono', monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .lf-link-clicks { font-size: 12px; color: var(--text2); min-width: 60px; text-align: right; }

        .lf-toggle { position: relative; width: 38px; height: 22px; display: inline-block; }
        .lf-toggle input { opacity: 0; width: 0; height: 0; }
        .lf-toggle-slider {
          position: absolute; inset: 0; background: var(--bg); border: 1px solid var(--border);
          border-radius: 22px; cursor: pointer; transition: 0.2s;
        }
        .lf-toggle-slider::before {
          content: ""; position: absolute; width: 16px; height: 16px;
          left: 2px; bottom: 2px; background: var(--text3); border-radius: 50%; transition: 0.2s;
        }
        .lf-toggle input:checked + .lf-toggle-slider { background: var(--accent); border-color: var(--accent); }
        .lf-toggle input:checked + .lf-toggle-slider::before { transform: translateX(16px); background: #fff; }

        /* THEMES */
        .lf-themes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        .lf-theme-card {
          border-radius: 12px; overflow: hidden; cursor: pointer;
          border: 2px solid transparent; transition: all 0.2s;
        }
        .lf-theme-card.active { border-color: var(--accent); box-shadow: 0 0 0 2px rgba(167,139,250,0.3); }
        .lf-theme-card:hover { transform: translateY(-2px); }
        .lf-theme-preview { height: 80px; display: flex; align-items: center; justify-content: center; }
        .lf-theme-dot { width: 24px; height: 24px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.3); }
        .lf-theme-name {
          font-size: 12px; font-weight: 500; text-align: center; padding: 8px;
          background: var(--bg3); color: var(--text2);
        }

        /* ANALYTICS */
        .lf-analytics-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 16px; }
        .lf-country-row {
          display: flex; align-items: center; gap: 10px; padding: 8px 0;
          border-bottom: 1px solid var(--border);
        }
        .lf-country-row:last-child { border: none; }
        .lf-country-flag { font-size: 18px; }
        .lf-country-name { flex: 1; font-size: 13px; }
        .lf-country-bar { width: 80px; height: 6px; background: var(--bg); border-radius: 3px; overflow: hidden; }
        .lf-country-fill { height: 100%; background: var(--accent); border-radius: 3px; }
        .lf-country-pct { font-size: 12px; color: var(--text3); width: 30px; text-align: right; }

        .lf-device-bars { display: flex; flex-direction: column; gap: 10px; }
        .lf-device-row { display: flex; align-items: center; gap: 10px; }
        .lf-device-label { width: 60px; font-size: 12px; color: var(--text2); }
        .lf-device-track { flex: 1; height: 8px; background: var(--bg); border-radius: 4px; overflow: hidden; }
        .lf-device-fill { height: 100%; border-radius: 4px; transition: width 0.8s ease; }
        .lf-device-pct { width: 30px; font-size: 12px; color: var(--text3); text-align: right; }

        /* SETTINGS */
        .lf-field { margin-bottom: 16px; }
        .lf-field-label { font-size: 11px; font-weight: 600; color: var(--text2); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px; display: block; }
        .lf-input {
          width: 100%; padding: 10px 12px; border-radius: 8px;
          border: 1px solid var(--border); background: var(--bg);
          color: var(--text); font-family: inherit; font-size: 13px;
        }
        .lf-input:focus { outline: none; border-color: var(--accent); }

        /* BUTTONS */
        .lf-btn {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 10px 18px; border-radius: 8px; border: none;
          background: linear-gradient(135deg, var(--accent), #ec4899);
          color: #fff; font-family: inherit; font-weight: 600;
          font-size: 13px; cursor: pointer; transition: all 0.2s;
        }
        .lf-btn:hover { filter: brightness(1.1); transform: translateY(-1px); }
        .lf-btn-outline {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 8px 14px; border-radius: 8px; border: 1px solid var(--border);
          background: none; color: var(--text2); font-family: inherit;
          font-size: 12px; cursor: pointer; transition: all 0.15s;
        }
        .lf-btn-outline:hover { border-color: var(--text3); color: var(--text); }

        .lf-add-link-btn {
          width: 100%; padding: 14px; border-radius: 10px; border: 2px dashed var(--border);
          background: none; color: var(--text3); font-family: inherit; font-size: 13px;
          cursor: pointer; transition: all 0.2s; display: flex; align-items: center;
          justify-content: center; gap: 8px;
        }
        .lf-add-link-btn:hover { border-color: var(--accent); color: var(--accent); }

        /* FEATURE LIST (for landing) */
        .lf-features { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin: 20px 0; }
        .lf-feature {
          display: flex; align-items: flex-start; gap: 10px; padding: 14px;
          background: var(--bg3); border-radius: 10px;
        }
        .lf-feature-icon { font-size: 20px; }
        .lf-feature-text h4 { font-size: 13px; font-weight: 600; margin-bottom: 2px; }
        .lf-feature-text p { font-size: 11px; color: var(--text3); line-height: 1.4; }

        /* RESPONSIVE */
        @media (max-width: 1100px) {
          .lf-preview-panel { display: none; }
        }
        @media (max-width: 768px) {
          .lf-sidebar { position: fixed; left: -240px; top: 0; bottom: 0; transition: left 0.3s; width: 240px; }
          .lf-sidebar.open { left: 0; }
          .lf-overlay.show { display: block; }
          .lf-mobile-bar { display: flex; }
          .lf-content { padding-top: 54px; }
          .lf-page { padding: 20px 16px 80px; }
          .lf-stats { grid-template-columns: 1fr; }
          .lf-analytics-grid { grid-template-columns: 1fr; }
          .lf-features { grid-template-columns: 1fr; }
          .lf-themes { grid-template-columns: repeat(2, 1fr); }
        }

        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--bg3); border-radius: 3px; }
      `}</style>

      {/* Mobile bar */}
      <div className="lf-mobile-bar">
        <button className="lf-mobile-btn" onClick={() => setMobileMenu(true)}>☰</button>
        <span style={{ fontWeight: 700, fontSize: 15 }}>LinkForge</span>
        <div className="lf-user-av" style={{ width: 28, height: 28, fontSize: 11 }}>S</div>
      </div>
      <div className={`lf-overlay ${mobileMenu ? "show" : ""}`} onClick={() => setMobileMenu(false)} />

      {/* Sidebar */}
      <aside className={`lf-sidebar ${mobileMenu ? "open" : ""}`}>
        <div className="lf-brand">
          <div className="lf-brand-mark">LF</div>
          <div>
            <div className="lf-brand-name">LinkForge</div>
            <div className="lf-brand-tag">Self-Hosted</div>
          </div>
        </div>
        <nav className="lf-nav">
          {nav.map(n => (
            <button key={n.id} className={`lf-nav-item ${view === n.id ? "active" : ""}`}
              onClick={() => { setView(n.id); setMobileMenu(false); }}>
              <span className="lf-nav-icon">{n.icon}</span>{n.label}
            </button>
          ))}
        </nav>
        <div className="lf-sidebar-foot">
          <div className="lf-user">
            <div className="lf-user-av">S</div>
            <div>
              <div className="lf-user-name">Sarah Chen</div>
              <div className="lf-user-url">links.sarah.co</div>
            </div>
          </div>
        </div>
      </aside>

      <div className="lf-main">
        <div className="lf-content">
          {/* DASHBOARD */}
          {view === "dashboard" && (
            <div className="lf-page">
              <h1 className="lf-page-title">Dashboard</h1>
              <p className="lf-page-sub">Your link page performance overview</p>

              <div className="lf-stats">
                <div className="lf-stat">
                  <div className="lf-stat-label">Total Views</div>
                  <div className="lf-stat-val">28,493</div>
                  <div className="lf-stat-change up">↑ 18% from last month</div>
                </div>
                <div className="lf-stat">
                  <div className="lf-stat-label">Total Clicks</div>
                  <div className="lf-stat-val">10,916</div>
                  <div className="lf-stat-change up">↑ 24% from last month</div>
                </div>
                <div className="lf-stat">
                  <div className="lf-stat-label">Click Rate</div>
                  <div className="lf-stat-val">38.3%</div>
                  <div className="lf-stat-change up">↑ 3.2% from last month</div>
                </div>
              </div>

              <div className="lf-card">
                <div className="lf-card-title">Views & Clicks (Last 14 Days)</div>
                <MiniChart data={ANALYTICS.daily} color="#a78bfa" height={60} />
              </div>

              <div className="lf-card">
                <div className="lf-card-title">Top Performing Links</div>
                {links.filter(l => l.enabled).sort((a, b) => b.clicks - a.clicks).slice(0, 4).map(l => (
                  <div key={l.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span>{l.icon}</span>
                      <span style={{ fontSize: 13, fontWeight: 500 }}>{l.title}</span>
                    </span>
                    <span style={{ fontSize: 13, color: "var(--accent)", fontWeight: 600 }}>{l.clicks.toLocaleString()} clicks</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* LINKS */}
          {view === "links" && (
            <div className="lf-page">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <div>
                  <h1 className="lf-page-title">Links</h1>
                  <p className="lf-page-sub" style={{ marginBottom: 0 }}>Drag to reorder. Toggle to show/hide.</p>
                </div>
                <button className="lf-btn">+ Add Link</button>
              </div>
              {links.map(link => (
                <div key={link.id} className="lf-link-item">
                  <span className="lf-link-drag">⠿</span>
                  <span className="lf-link-icon">{link.icon}</span>
                  <div className="lf-link-info">
                    <div className="lf-link-title">{link.title}</div>
                    <div className="lf-link-url">{link.url}</div>
                  </div>
                  <span className="lf-link-clicks">{link.clicks.toLocaleString()} clicks</span>
                  <label className="lf-toggle">
                    <input type="checkbox" checked={link.enabled} onChange={() => toggleLink(link.id)} />
                    <span className="lf-toggle-slider" />
                  </label>
                  <button className="lf-btn-outline" style={{ padding: "6px 10px" }}>✏️</button>
                </div>
              ))}
              <button className="lf-add-link-btn">+ Add New Link</button>
            </div>
          )}

          {/* APPEARANCE */}
          {view === "appearance" && (
            <div className="lf-page">
              <h1 className="lf-page-title">Appearance</h1>
              <p className="lf-page-sub">Customize your page theme and style</p>

              <div className="lf-card">
                <div className="lf-card-title">Theme</div>
                <div className="lf-themes">
                  {THEMES.map(t => (
                    <div key={t.id} className={`lf-theme-card ${theme === t.id ? "active" : ""}`} onClick={() => setTheme(t.id)}>
                      <div className="lf-theme-preview" style={{ background: t.bg }}>
                        <div className="lf-theme-dot" style={{ background: t.accent }} />
                      </div>
                      <div className="lf-theme-name">{t.name}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lf-card">
                <div className="lf-card-title">Profile</div>
                <div className="lf-field">
                  <label className="lf-field-label">Display Name</label>
                  <input className="lf-input" value={profile.name} readOnly />
                </div>
                <div className="lf-field">
                  <label className="lf-field-label">Bio</label>
                  <input className="lf-input" value={profile.bio} readOnly />
                </div>
                <div className="lf-field">
                  <label className="lf-field-label">Avatar</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div className="lf-user-av" style={{ width: 48, height: 48, fontSize: 18 }}>S</div>
                    <button className="lf-btn-outline">Upload Image</button>
                  </div>
                </div>
              </div>

              <div className="lf-card">
                <div className="lf-card-title">Button Style</div>
                <div style={{ display: "flex", gap: 10 }}>
                  {["Rounded", "Pill", "Square", "Outline"].map(s => (
                    <button key={s} className="lf-btn-outline" style={s === "Rounded" ? { borderColor: "var(--accent)", color: "var(--accent)" } : {}}>{s}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ANALYTICS */}
          {view === "analytics" && (
            <div className="lf-page">
              <h1 className="lf-page-title">Analytics</h1>
              <p className="lf-page-sub">Understand your audience and optimize your links</p>

              <div className="lf-stats">
                <div className="lf-stat">
                  <div className="lf-stat-label">Page Views</div>
                  <div className="lf-stat-val">28,493</div>
                  <div className="lf-stat-change up">↑ 18%</div>
                </div>
                <div className="lf-stat">
                  <div className="lf-stat-label">Link Clicks</div>
                  <div className="lf-stat-val">10,916</div>
                  <div className="lf-stat-change up">↑ 24%</div>
                </div>
                <div className="lf-stat">
                  <div className="lf-stat-label">Unique Visitors</div>
                  <div className="lf-stat-val">19,207</div>
                  <div className="lf-stat-change up">↑ 15%</div>
                </div>
              </div>

              <div className="lf-card">
                <div className="lf-card-title">Traffic (Last 14 Days)</div>
                <MiniChart data={ANALYTICS.daily} color="#a78bfa" height={70} />
              </div>

              <div className="lf-analytics-grid">
                <div className="lf-card">
                  <div className="lf-card-title">Top Countries</div>
                  {ANALYTICS.topCountries.map(c => (
                    <div key={c.name} className="lf-country-row">
                      <span className="lf-country-flag">{c.flag}</span>
                      <span className="lf-country-name">{c.name}</span>
                      <div className="lf-country-bar"><div className="lf-country-fill" style={{ width: `${c.pct}%` }} /></div>
                      <span className="lf-country-pct">{c.pct}%</span>
                    </div>
                  ))}
                </div>
                <div className="lf-card">
                  <div className="lf-card-title">Devices</div>
                  <div className="lf-device-bars">
                    {Object.entries(ANALYTICS.devices).map(([k, v]) => (
                      <div key={k} className="lf-device-row">
                        <span className="lf-device-label">{k}</span>
                        <div className="lf-device-track">
                          <div className="lf-device-fill" style={{ width: `${v}%`, background: k === "mobile" ? "var(--accent)" : k === "desktop" ? "#ec4899" : "#fbbf24" }} />
                        </div>
                        <span className="lf-device-pct">{v}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {view === "settings" && (
            <div className="lf-page">
              <h1 className="lf-page-title">Settings</h1>
              <p className="lf-page-sub">Configure your LinkForge instance</p>

              <div className="lf-card">
                <div className="lf-card-title">🌐 Custom Domain</div>
                <div className="lf-field">
                  <label className="lf-field-label">Your Domain</label>
                  <input className="lf-input" value="links.sarah.co" readOnly />
                </div>
                <div style={{ fontSize: 12, color: "var(--green)", display: "flex", alignItems: "center", gap: 6 }}>
                  ✓ SSL Active · DNS Verified
                </div>
              </div>

              <div className="lf-card">
                <div className="lf-card-title">🔒 SEO & Meta</div>
                <div className="lf-field">
                  <label className="lf-field-label">Page Title</label>
                  <input className="lf-input" value="Sarah Chen — Designer & Creator" readOnly />
                </div>
                <div className="lf-field">
                  <label className="lf-field-label">Meta Description</label>
                  <input className="lf-input" value="UI Designer crafting beautiful digital experiences. Book a call, check my portfolio, or grab free resources." readOnly />
                </div>
                <div className="lf-field">
                  <label className="lf-field-label">OG Image</label>
                  <button className="lf-btn-outline">Upload OG Image</button>
                </div>
              </div>

              <div className="lf-card">
                <div className="lf-card-title">📊 Integrations</div>
                <div className="lf-features" style={{ margin: 0 }}>
                  <div className="lf-feature">
                    <span className="lf-feature-icon">📍</span>
                    <div className="lf-feature-text">
                      <h4>Google Analytics</h4>
                      <p>Track with your GA4 property</p>
                    </div>
                  </div>
                  <div className="lf-feature">
                    <span className="lf-feature-icon">🔵</span>
                    <div className="lf-feature-text">
                      <h4>Facebook Pixel</h4>
                      <p>Retargeting and conversion tracking</p>
                    </div>
                  </div>
                  <div className="lf-feature">
                    <span className="lf-feature-icon">📧</span>
                    <div className="lf-feature-text">
                      <h4>Email Collection</h4>
                      <p>Mailchimp, ConvertKit, Resend</p>
                    </div>
                  </div>
                  <div className="lf-feature">
                    <span className="lf-feature-icon">🪝</span>
                    <div className="lf-feature-text">
                      <h4>Webhooks</h4>
                      <p>Send events to any endpoint</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lf-card" style={{ borderColor: "rgba(248,113,113,0.3)" }}>
                <div className="lf-card-title" style={{ color: "var(--red)" }}>⚠️ Danger Zone</div>
                <p style={{ fontSize: 13, color: "var(--text3)", marginBottom: 12 }}>Delete your account and all associated data. This action is irreversible.</p>
                <button className="lf-btn-outline" style={{ borderColor: "var(--red)", color: "var(--red)" }}>Delete Account</button>
              </div>
            </div>
          )}
        </div>

        {/* LIVE PREVIEW */}
        <div className="lf-preview-panel">
          <div>
            <div style={{ textAlign: "center", marginBottom: 12, fontSize: 11, color: "var(--text3)", textTransform: "uppercase", letterSpacing: 1.5 }}>Live Preview</div>
            <PhonePreview links={links} theme={theme} profile={profile} />
            <div style={{ textAlign: "center", marginTop: 12 }}>
              <span style={{ fontSize: 11, color: "var(--text3)", fontFamily: "'JetBrains Mono', monospace" }}>links.sarah.co</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
