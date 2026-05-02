"use client";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-8 text-center">
      <div className="mb-3 text-3xl">⚠️</div>
      <h3 className="mb-1 text-lg font-bold">Something went wrong</h3>
      <p className="mb-4 text-sm" style={{ color: "var(--text3)" }}>
        {error.message || "An unexpected error occurred."}
      </p>
      <button
        onClick={reset}
        className="rounded-lg px-4 py-2 text-sm font-medium text-white"
        style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
      >
        Try Again
      </button>
    </div>
  );
}