import type { Color, ColorRole } from "./types";

export interface Theme {
  id: string;
  name: string;
  /** true si el fondo es claro (la UI ajusta contrastes). */
  light: boolean;
  colors: Record<ColorRole, string>;
  /** Familias tipográficas del lienzo. */
  sans: string;
  mono: string;
}

const SANS = "Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

export const THEMES: Theme[] = [
  {
    id: "carbon",
    name: "Carbón",
    light: false,
    sans: SANS,
    mono: MONO,
    colors: {
      bg: "#0B0E14",
      ink: "#E8EAF2",
      muted: "#6B7390",
      accent: "#FF7A29",
      blue: "#3B9EFF",
      green: "#22C55E",
      red: "#F0506E",
      violet: "#A78BFA",
    },
  },
  {
    id: "paper",
    name: "Papel",
    light: true,
    sans: SANS,
    mono: MONO,
    colors: {
      bg: "#FBFAF7",
      ink: "#1A1D26",
      muted: "#8A8F9E",
      accent: "#D9480F",
      blue: "#1C6FD4",
      green: "#177245",
      red: "#C92A42",
      violet: "#6D4AC9",
    },
  },
  {
    id: "blueprint",
    name: "Plano",
    light: false,
    sans: SANS,
    mono: MONO,
    colors: {
      bg: "#0A2540",
      ink: "#DCE9F7",
      muted: "#5C7FA3",
      accent: "#FFD166",
      blue: "#7FD1FF",
      green: "#7CE0B0",
      red: "#FF8FA3",
      violet: "#C0B7FF",
    },
  },
  {
    id: "contrast",
    name: "Alto contraste",
    light: false,
    sans: SANS,
    mono: MONO,
    colors: {
      bg: "#000000",
      ink: "#FFFFFF",
      muted: "#B7B7B7",
      accent: "#FFB000",
      blue: "#4FC3F7",
      green: "#69F0AE",
      red: "#FF6E6E",
      violet: "#D0A9FF",
    },
  },
];

export const DEFAULT_THEME = THEMES[0];

export function getTheme(id: string | undefined): Theme {
  return THEMES.find((t) => t.id === id) ?? DEFAULT_THEME;
}

/** Resuelve un rol del tema (o devuelve el color CSS tal cual). */
export function resolveColor(color: Color | undefined, theme: Theme, fallback: ColorRole = "ink"): string {
  const key = (color ?? fallback) as ColorRole;
  return theme.colors[key] ?? (color as string) ?? theme.colors[fallback];
}

/** Convierte "#RRGGBB" + alpha a rgba() — sirve para rellenos suaves. */
export function withAlpha(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
