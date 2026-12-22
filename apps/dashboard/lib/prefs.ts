import type { ProjectMode } from "@agencyos/core";

export const PREFS_COOKIE = "agencyos_prefs";

export interface Prefs {
  theme: "dark" | "light";
  animations: boolean;
  reducedMotion: boolean;
  defaultMode: ProjectMode;
  officeLabels: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  theme: "dark", animations: true, reducedMotion: false, defaultMode: "eco", officeLabels: true,
};

/** La cookie es entrada no fiable: cada campo se valida por separado. */
export function parsePrefs(raw: string | undefined): Prefs {
  let data: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? "{}");
    if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
  } catch {
    // Cookie dañada: se usan los valores por defecto.
  }
  const flag = (key: keyof Prefs) => (typeof data[key] === "boolean" ? data[key] : DEFAULT_PREFS[key]) as boolean;
  return {
    theme: data.theme === "light" ? "light" : "dark",
    animations: flag("animations"),
    reducedMotion: flag("reducedMotion"),
    defaultMode: data.defaultMode === "standard" || data.defaultMode === "premium" ? data.defaultMode : "eco",
    officeLabels: flag("officeLabels"),
  };
}
