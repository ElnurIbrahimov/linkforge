import { type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export function Input({ label, className = "", ...props }: InputProps) {
  return (
    <div className="mb-4 last:mb-0">
      {label && (
        <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
          {label}
        </label>
      )}
      <input
        className={`w-full rounded-lg border px-3 py-2.5 text-sm ${className}`}
        style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
        {...props}
      />
    </div>
  );
}
