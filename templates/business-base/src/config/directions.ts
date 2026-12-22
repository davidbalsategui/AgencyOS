// Tres direcciones visuales sobre los mismos componentes. La maquetación propia de
// cada una está en styles/directions.css; aquí van los valores.
import type { Colors, Direction } from "./types.ts";

export interface DirectionTokens {
  label: string;
  colors: Colors;
  fonts: { display: string; body: string };
  vars: Record<string, string>;
}

export const DIRECTIONS: Record<Direction, DirectionTokens> = {
  editorial: {
    label: "Editorial",
    colors: {
      background: "#f4f4f2", surface: "#e5e7e2", text: "#191c1b", muted: "#4a514e",
      primary: "#5c1f2b", onPrimary: "#ffffff", secondary: "#c9d0c6", onSecondary: "#191c1b",
      line: "#bfc4bc", control: "#6b726e",
    },
    fonts: { display: "'Bodoni Moda Variable', Didot, serif", body: "'Instrument Sans Variable', system-ui, sans-serif" },
    vars: {
      "--display-weight": "500", "--display-tracking": "-0.015em", "--display-leading": "1.02",
      "--radius-control": "0", "--radius-surface": "0", "--radius-media": "0", "--shadow": "none",
    },
  },
  modern: {
    label: "Modern",
    colors: {
      background: "#ffffff", surface: "#edf1f7", text: "#0e1a2e", muted: "#475569",
      primary: "#1c46c7", onPrimary: "#ffffff", secondary: "#b9f0dc", onSecondary: "#0e1a2e",
      line: "#ccd5e3", control: "#64748b",
    },
    fonts: { display: "'Schibsted Grotesk Variable', system-ui, sans-serif", body: "'Schibsted Grotesk Variable', system-ui, sans-serif" },
    vars: {
      "--display-weight": "750", "--display-tracking": "-0.03em", "--display-leading": "1.05",
      "--radius-control": "0.375rem", "--radius-surface": "0.75rem", "--radius-media": "0.75rem",
      "--shadow": "0 18px 40px -24px rgb(14 26 46 / 0.35)",
    },
  },
  warm: {
    label: "Warm",
    colors: {
      background: "#edf0e2", surface: "#dfe5cc", text: "#232b1a", muted: "#48523a",
      primary: "#46561f", onPrimary: "#ffffff", secondary: "#e8b339", onSecondary: "#232b1a",
      line: "#bdc6a6", control: "#677052",
    },
    fonts: { display: "'Young Serif', Georgia, serif", body: "'Figtree Variable', system-ui, sans-serif" },
    vars: {
      "--display-weight": "400", "--display-tracking": "-0.005em", "--display-leading": "1.12",
      "--radius-control": "999px", "--radius-surface": "1.5rem", "--radius-media": "1.5rem", "--shadow": "none",
    },
  },
};
