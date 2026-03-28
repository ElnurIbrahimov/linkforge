import { type ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md";
}

export function Button({ variant = "primary", size = "md", className = "", children, ...props }: ButtonProps) {
  const base = "inline-flex items-center gap-1.5 font-semibold transition-all cursor-pointer disabled:opacity-50";
  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-lg",
    md: "px-[18px] py-2.5 text-[13px] rounded-lg",
  };
  const variants = {
    primary: "text-white hover:brightness-110 hover:-translate-y-px",
    outline: "border border-[var(--border)] text-[var(--text2)] hover:border-[var(--text3)] hover:text-[var(--text)]",
    danger: "border border-[var(--red)] text-[var(--red)] hover:bg-[var(--red)]/10",
    ghost: "text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--bg3)]",
  };

  return (
    <button
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      style={variant === "primary" ? { background: "linear-gradient(135deg, var(--accent), #ec4899)" } : undefined}
      {...props}
    >
      {children}
    </button>
  );
}
