"use client";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ checked, onChange }: ToggleProps) {
  return (
    <label className="relative inline-block h-[22px] w-[38px] cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span className="absolute inset-0 rounded-full border border-[var(--border)] bg-[var(--bg)] transition-all peer-checked:border-[var(--accent)] peer-checked:bg-[var(--accent)]" />
      <span className="absolute bottom-[2px] left-[2px] h-4 w-4 rounded-full bg-[var(--text3)] transition-transform peer-checked:translate-x-4 peer-checked:bg-white" />
    </label>
  );
}
