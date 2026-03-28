export interface Theme {
  id: string;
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
];

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}
