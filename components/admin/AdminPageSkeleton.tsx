interface Props {
  variant?: "analytics" | "form" | "list";
}

export function AdminPageSkeleton({ variant = "form" }: Props) {
  return (
    <div className="animate-pulse">
      <div className="mb-2 h-8 w-48 rounded-lg" style={{ background: "var(--bg3)" }} />
      <div className="mb-8 h-4 w-72 rounded-lg" style={{ background: "var(--bg3)", opacity: 0.5 }} />

      {variant === "analytics" && (
        <>
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-xl border" style={{ background: "var(--bg2)", borderColor: "var(--border)" }} />
            ))}
          </div>
          <div className="mb-4 h-40 rounded-xl border" style={{ background: "var(--bg2)", borderColor: "var(--border)" }} />
          <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="h-56 rounded-xl border" style={{ background: "var(--bg2)", borderColor: "var(--border)" }} />
            <div className="h-56 rounded-xl border" style={{ background: "var(--bg2)", borderColor: "var(--border)" }} />
          </div>
          <div className="h-56 rounded-xl border" style={{ background: "var(--bg2)", borderColor: "var(--border)" }} />
        </>
      )}

      {variant === "form" && (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-40 rounded-xl border" style={{ background: "var(--bg2)", borderColor: "var(--border)" }} />
          ))}
        </div>
      )}

      {variant === "list" && (
        <div className="space-y-3">
          <div className="h-12 w-32 rounded-lg" style={{ background: "var(--bg3)" }} />
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-20 rounded-xl border" style={{ background: "var(--bg2)", borderColor: "var(--border)" }} />
          ))}
        </div>
      )}
    </div>
  );
}
