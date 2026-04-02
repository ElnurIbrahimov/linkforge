import type { ThemeId } from "@/lib/types";

export interface Theme {
  id: ThemeId;
  name: string;
  bg: string;
  text: string;
  card: string;
  accent: string;
  border: string;
}

export const THEMES: Theme[] = [
  {
    id: "midnight",
    name: "Midnight",
    bg: "linear-gradient(145deg, #0f0c29, #302b63, #24243e)",
    text: "#fff",
    card: "rgba(255,255,255,0.08)",
    accent: "#a78bfa",
    border: "rgba(255,255,255,0.1)",
  },
  {
    id: "sunrise",
    name: "Sunrise",
    bg: "linear-gradient(145deg, #ff9a9e, #fecfef, #fdfbfb)",
    text: "#2d1b36",
    card: "rgba(255,255,255,0.6)",
    accent: "#e84393",
    border: "rgba(0,0,0,0.06)",
  },
  {
    id: "ocean",
    name: "Ocean",
    bg: "linear-gradient(145deg, #0c3547, #134e5e, #1a6b7a)",
    text: "#e0f7fa",
    card: "rgba(255,255,255,0.07)",
    accent: "#00e5ff",
    border: "rgba(255,255,255,0.08)",
  },
  {
    id: "forest",
    name: "Forest",
    bg: "linear-gradient(145deg, #0b3d0b, #1a5e1a, #2d7a2d)",
    text: "#e8f5e9",
    card: "rgba(255,255,255,0.08)",
    accent: "#69f0ae",
    border: "rgba(255,255,255,0.1)",
  },
  {
    id: "noir",
    name: "Noir",
    bg: "#0a0a0a",
    text: "#fafafa",
    card: "rgba(255,255,255,0.05)",
    accent: "#fafafa",
    border: "rgba(255,255,255,0.08)",
  },
  {
    id: "cream",
    name: "Cream",
    bg: "#faf8f0",
    text: "#1a1a1a",
    card: "rgba(0,0,0,0.03)",
    accent: "#c0392b",
    border: "rgba(0,0,0,0.08)",
  },
  {
    id: "glass",
    name: "Liquid Glass",
    bg: "linear-gradient(145deg, #0f172a, #1e293b, #0f172a)",
    text: "#f8fafc",
    card: "rgba(255,255,255,0.06)",
    accent: "#38bdf8",
    border: "rgba(255,255,255,0.08)",
  },
  {
    id: "aurora",
    name: "Aurora",
    bg: "linear-gradient(145deg, #0a0a1a, #1a0a2e, #0a1a2e)",
    text: "#e2e8f0",
    card: "rgba(255,255,255,0.05)",
    accent: "#c084fc",
    border: "rgba(255,255,255,0.06)",
  },
  {
    id: "sunset-blaze",
    name: "Sunset Blaze",
    bg: "linear-gradient(145deg, #1a0505, #2d1010, #1a0a05)",
    text: "#fef2f2",
    card: "rgba(255,255,255,0.06)",
    accent: "#fb923c",
    border: "rgba(255,255,255,0.08)",
  },
  {
    id: "cyberpunk",
    name: "Cyberpunk",
    bg: "linear-gradient(145deg, #0a0a0a, #1a0a1a, #0a0a1a)",
    text: "#f0abfc",
    card: "rgba(255,255,255,0.04)",
    accent: "#22d3ee",
    border: "rgba(139,92,246,0.15)",
  },
];

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}
