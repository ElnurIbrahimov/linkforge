interface CardProps {
  title?: string;
  danger?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Card({ title, danger, children, className = "" }: CardProps) {
  return (
    <div
      className={`mb-4 rounded-xl border p-5 ${className}`}
      style={{
        background: "var(--bg2)",
        borderColor: danger ? "rgba(248,113,113,0.3)" : "var(--border)",
      }}
    >
      {title && (
        <h3 className="mb-3.5 text-[15px] font-semibold" style={danger ? { color: "var(--red)" } : undefined}>
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}
