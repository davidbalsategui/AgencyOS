import { DIRECTIONS } from "../config/directions.ts";
import type { Direction, Theme } from "../config/types.ts";

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Variables CSS de la dirección con los ajustes del cliente. */
export function themeStyle(direction: Direction, theme: Theme = {}): string {
  const base = DIRECTIONS[direction];
  const colors = { ...base.colors, ...theme.colors };
  const fonts = { ...base.fonts, ...theme.fonts };
  for (const value of Object.values(colors)) {
    if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`Color no válido (usa #rrggbb): ${value}`);
  }
  const vars = {
    ...Object.fromEntries(Object.entries(colors).map(([k, v]) => [`--color-${kebab(k)}`, v])),
    "--font-display": fonts.display,
    "--font-body": fonts.body,
    ...base.vars,
  };
  return Object.entries(vars).map(([k, v]) => `${k}:${v};`).join("");
}
