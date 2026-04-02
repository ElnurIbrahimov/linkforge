import type { FontId } from "@/lib/types";

export const FONT_STACKS: Record<FontId, string> = {
  outfit: '"Segoe UI Variable Display", "Aptos Display", system-ui, sans-serif',
  inter: 'Inter, "Segoe UI", Arial, sans-serif',
  "dm-sans": '"DM Sans", "Trebuchet MS", "Segoe UI", sans-serif',
  "space-grotesk": '"Space Grotesk", Bahnschrift, "Arial Narrow", sans-serif',
  "plus-jakarta": '"Plus Jakarta Sans", Aptos, "Segoe UI", sans-serif',
};

export function getFontStack(font: FontId | null | undefined): string {
  if (!font) return FONT_STACKS.outfit;
  return FONT_STACKS[font] || FONT_STACKS.outfit;
}
