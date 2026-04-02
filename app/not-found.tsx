import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center" style={{ background: "var(--bg)", color: "var(--text)" }}>
      <div className="text-center">
        <div className="mb-4 text-7xl font-black tracking-tighter opacity-10">404</div>
        <h1 className="mb-2 text-xl font-bold">Page not found</h1>
        <p className="mb-6 text-sm" style={{ color: "var(--text3)" }}>
          The page you're looking for doesn't exist.
        </p>
        <Link
          href="/"
          className="inline-block rounded-lg px-6 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110"
          style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
