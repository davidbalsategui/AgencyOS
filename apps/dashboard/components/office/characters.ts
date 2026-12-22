// Ocho personajes originales. Cada uno cambia silueta, pelo, ropa y accesorios.
import { Painter, shade } from "./pixel";

type Hair = "short" | "bob" | "bun" | "curly" | "long" | "buzz" | "spiky" | "crest";
interface Look {
  skin: string; hair: string; style: Hair; top: string; accent: string; legs: string; shoes: string;
  glasses?: boolean; headphones?: boolean; tie?: boolean; hood?: boolean; scarf?: boolean; visor?: boolean;
}

export const LOOKS: Record<string, Look> = {
  atlas: { skin: "#d9a47c", hair: "#33251f", style: "short", top: "#262a3d", accent: "#8b5cf6", legs: "#1d2030", shoes: "#111319", tie: true },
  nova: { skin: "#f0c39c", hair: "#6b3f2a", style: "bun", top: "#2f6fc4", accent: "#bcd6f5", legs: "#2c3652", shoes: "#1a1d27", glasses: true },
  luna: { skin: "#a86f4e", hair: "#241a2e", style: "curly", top: "#d9548c", accent: "#ffd1e3", legs: "#3b2f4a", shoes: "#e9e4f0" },
  leo: { skin: "#eab48c", hair: "#c4632b", style: "spiky", top: "#e0822f", accent: "#fff0dc", legs: "#4a4038", shoes: "#2b2420", scarf: true },
  axel: { skin: "#f2c9a5", hair: "#d8b45a", style: "short", top: "#2f9e62", accent: "#bff0d3", legs: "#34405c", shoes: "#dfe5ee", headphones: true, hood: true },
  kai: { skin: "#8a5a3f", hair: "#15181f", style: "buzz", top: "#178f93", accent: "#9df0ee", legs: "#252b36", shoes: "#14171d" },
  sage: { skin: "#e3ae84", hair: "#4a2f22", style: "long", top: "#d6a817", accent: "#fff1b0", legs: "#46523a", shoes: "#2a2f22" },
  orion: { skin: "#c9d2de", hair: "#f1f4f8", style: "crest", top: "#dfe4ec", accent: "#38bdf8", legs: "#8b94a6", shoes: "#4a5262", visor: true },
};

export const CHARACTER_W = 20;
export const CHARACTER_H = 34;
export const FEET: [number, number] = [10, 32];

export type Pose = "stand" | "walkA" | "walkB" | "sit" | "typeA" | "typeB" | "read" | "cheer" | "back" | "backWalkA" | "backWalkB";

export function characterCanvas(id: string, pose: Pose, blink = false): HTMLCanvasElement {
  const look = LOOKS[id] ?? LOOKS.atlas!;
  const p = new Painter(CHARACTER_W, CHARACTER_H, 0, 0);
  const r = (x: number, y: number, w: number, h: number, c: string) => p.rect(x, y, w, h, c);
  const back = pose.startsWith("back");
  const seated = pose === "sit" || pose === "typeA" || pose === "typeB" || pose === "read";
  const step = pose === "walkA" || pose === "backWalkA" ? 1 : pose === "walkB" || pose === "backWalkB" ? -1 : 0;
  // Sentado, el torso baja: las piernas quedan bajo la mesa.
  const y = seated ? 3 : 0;

  if (!seated) {
    r(6, 25, 3, 6 + (step > 0 ? -1 : 0), look.legs);
    r(11, 25, 3, 6 + (step < 0 ? -1 : 0), look.legs);
    r(5, step > 0 ? 30 : 31, 4, 2, look.shoes);
    r(11, step < 0 ? 30 : 31, 4, 2, look.shoes);
  } else {
    r(5, 27, 10, 3, look.legs);
  }

  // Torso y brazos.
  r(5, 15 + y, 10, 11, look.top);
  r(13, 15 + y, 2, 11, shade(look.top, -0.2));
  r(5, 24 + y, 10, 1, shade(look.top, -0.35));
  const arm = (x: number, top: number, h: number) => {
    r(x, top, 2, h, shade(look.top, -0.1));
    r(x, top + h, 2, 2, look.skin);
  };
  if (pose === "typeA" || pose === "typeB") {
    arm(3, 16 + y, pose === "typeA" ? 5 : 6);
    arm(15, 16 + y, pose === "typeA" ? 6 : 5);
  } else if (pose === "cheer") {
    r(2, 8, 2, 9, look.top);
    r(2, 6, 2, 2, look.skin);
    r(16, 8, 2, 9, look.top);
    r(16, 6, 2, 2, look.skin);
  } else if (pose === "read") {
    arm(3, 16 + y, 4);
    arm(15, 16 + y, 4);
    r(5, 19 + y, 10, 7, "#eee9dc");
    for (let i = 0; i < 3; i++) r(7, 21 + y + i * 2, 6 - i, 1, look.accent);
  } else {
    arm(3, 16 + y + (step > 0 ? 1 : 0), 7);
    arm(15, 16 + y + (step < 0 ? 1 : 0), 7);
  }
  if (!back) {
    if (look.tie) { r(9, 15 + y, 2, 2, "#f4f4f5"); r(9, 17 + y, 2, 6, look.accent); }
    else if (look.scarf) { r(6, 14 + y, 8, 3, look.accent); r(7, 17 + y, 2, 5, look.accent); }
    else if (look.hood) { r(8, 16 + y, 1, 5, look.accent); r(11, 16 + y, 1, 5, look.accent); }
    else if (pose !== "read") { r(8, 15 + y, 4, 1, look.accent); r(7, 20 + y, 3, 2, look.accent); }
  }
  if (look.hood) r(5, 14 + y, 10, back ? 6 : 2, shade(look.top, -0.25));

  // Cabeza.
  r(6, 5 + y, 8, 9, look.skin);
  r(5, 7 + y, 10, 5, look.skin);
  r(8, 14 + y, 4, 1, shade(look.skin, -0.2));
  if (!back) {
    if (look.visor) { r(6, 8 + y, 8, 3, "#1d2733"); r(7, 9 + y, blink ? 1 : 6, 1, look.accent); }
    else if (blink) { r(7, 10 + y, 2, 1, shade(look.skin, -0.4)); r(11, 10 + y, 2, 1, shade(look.skin, -0.4)); }
    else { r(7, 9 + y, 2, 2, "#1d1a22"); r(11, 9 + y, 2, 2, "#1d1a22"); }
    r(9, 12 + y, 2, 1, shade(look.skin, -0.35));
    if (look.glasses) {
      for (const x of [6, 10]) { r(x, 8 + y, 4, 1, "#232838"); r(x, 11 + y, 4, 1, "#232838"); r(x, 8 + y, 1, 4, "#232838"); r(x + 3, 8 + y, 1, 4, "#232838"); }
    }
  }

  // Pelo.
  const hair = look.hair;
  r(6, 3 + y, 8, 4, hair);
  r(5, 5 + y, 10, 2, hair);
  if (back) r(5, 7 + y, 10, look.style === "buzz" ? 3 : 6, hair);
  if (look.style === "short") { r(5, 7 + y, 1, 3, hair); r(14, 7 + y, 1, 3, hair); r(7, 2 + y, 6, 1, hair); }
  if (look.style === "bun") { r(7, y, 6, 3, hair); r(5, 7 + y, 1, 4, hair); r(14, 7 + y, 1, 4, hair); }
  if (look.style === "curly") { for (const [x, top] of [[4, 4], [3, 7], [4, 10], [15, 4], [16, 7], [15, 10], [7, 1], [11, 1]] as const) r(x, top + y, 2, 3, hair); r(5, 2 + y, 10, 3, hair); }
  if (look.style === "long") { r(4, 6 + y, 2, 11, hair); r(14, 6 + y, 2, 11, hair); if (back) r(5, 13 + y, 10, 5, hair); }
  if (look.style === "spiky") { for (const x of [5, 8, 11]) { r(x, 1 + y, 2, 3, hair); r(x + 1, y, 1, 1, hair); } r(12, 6 + y, 3, 2, hair); }
  if (look.style === "crest") { r(8, y, 4, 4, hair); r(9, y, 2, 1, look.accent); r(5, 7 + y, 1, 4, shade(hair, -0.2)); r(14, 7 + y, 1, 4, shade(hair, -0.2)); }
  if (look.headphones) {
    r(5, 3 + y, 10, 1, "#1d2030");
    r(3, 7 + y, 3, 5, "#1d2030"); r(14, 7 + y, 3, 5, "#1d2030");
    r(3, 8 + y, 1, 3, look.accent); r(16, 8 + y, 1, 3, look.accent);
  }
  return p.canvas;
}

export type Badge = "working" | "reviewing" | "waiting" | "blocked" | "done";

/** La forma distingue el estado, además del color. */
export function badgeCanvas(kind: Badge): HTMLCanvasElement {
  const p = new Painter(13, 13, 0, 0);
  const r = (x: number, y: number, w: number, h: number, c: string) => p.rect(x, y, w, h, c);
  if (kind === "blocked") {
    p.poly([[6, 0], [13, 12], [0, 12]], "#ef4444");
    r(6, 4, 1, 5, "#ffffff"); r(6, 10, 1, 1, "#ffffff");
    return p.canvas;
  }
  r(1, 0, 11, 11, "#1d1830"); r(0, 1, 13, 9, "#1d1830"); r(4, 11, 5, 2, "#1d1830");
  r(2, 1, 9, 9, "#f4f4f5"); r(1, 2, 11, 7, "#f4f4f5"); r(5, 11, 3, 1, "#f4f4f5"); r(6, 12, 1, 1, "#f4f4f5");
  if (kind === "working") for (const x of [2, 5, 8]) r(x, 5, 2, 2, "#6d28d9");
  if (kind === "reviewing") { r(3, 2, 4, 1, "#0f6d8c"); r(3, 6, 4, 1, "#0f6d8c"); r(2, 3, 1, 3, "#0f6d8c"); r(7, 3, 1, 3, "#0f6d8c"); r(8, 7, 2, 2, "#0f6d8c"); }
  if (kind === "waiting") { r(3, 2, 7, 1, "#92400e"); r(4, 3, 5, 1, "#92400e"); r(5, 4, 3, 1, "#92400e"); r(6, 5, 1, 1, "#92400e"); r(5, 6, 3, 1, "#92400e"); r(4, 7, 5, 1, "#92400e"); r(3, 8, 7, 1, "#92400e"); }
  if (kind === "done") { r(2, 5, 2, 2, "#166534"); r(4, 7, 2, 2, "#166534"); r(6, 5, 2, 2, "#166534"); r(8, 3, 2, 2, "#166534"); }
  return p.canvas;
}
