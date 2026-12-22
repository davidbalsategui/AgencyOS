// Muebles originales. Cada uno se dibuja en coordenadas locales de baldosa (0,0 = esquina trasera).
import type { Furniture, FurnitureKind } from "@/lib/office/world";
import { iso, Painter, shade, TH, TW } from "./pixel";

const WOOD = "#a9713f";
const DARK = "#5b3b2b";
const METAL = "#4a5262";
const LEAF = "#3f8f5a";

function monitor(p: Painter, x: number, y: number, z: number, screen: string) {
  p.box(x + 0.2, y + 0.18, 0.18, 0.12, z, 3, METAL);
  const [sx, sy] = iso(x, y + 0.3, z + 3);
  p.poly([[sx, sy - 11], [sx + 12, sy - 5], [sx + 12, sy + 6], [sx, sy]], "#1c212c");
  p.poly([[sx + 1, sy - 9], [sx + 11, sy - 4], [sx + 11, sy + 4], [sx + 1, sy - 1]], screen);
  for (let i = 0; i < 3; i++) p.line([sx + 2, sy - 7 + i * 3], [sx + 5 + ((i * 3) % 5), sy - 5 + i * 3], shade(screen, 0.55));
}

const mug = (p: Painter, x: number, y: number, z: number, color: string) => {
  const [sx, sy] = iso(x, y, z);
  p.rect(sx - 2, sy - 4, 4, 4, color);
  p.rect(sx + 2, sy - 3, 1, 2, color);
  p.rect(sx - 2, sy - 5, 4, 1, shade(color, 0.5));
};
const keyboard = (p: Painter, x: number, y: number, z: number) => {
  p.flat(x, y, 0.55, 0.24, z + 1, "#2a303c");
  p.flat(x + 0.06, y + 0.05, 0.43, 0.14, z + 1, "#77839a");
};
const paper = (p: Painter, x: number, y: number, z: number, ink: string) => {
  p.flat(x, y, 0.34, 0.34, z + 1, "#eee9dc");
  p.line(iso(x + 0.06, y + 0.1, z + 1), iso(x + 0.28, y + 0.1, z + 1), ink);
  p.line(iso(x + 0.06, y + 0.22, z + 1), iso(x + 0.2, y + 0.22, z + 1), ink);
};

/** Accesorios propios de cada puesto. */
function deskTop(p: Painter, agent: string, z: number) {
  const screens: Record<string, string> = {
    atlas: "#7c5cd6", nova: "#3f7fd0", luna: "#d0558f", leo: "#d9823b",
    axel: "#2f9e62", kai: "#1f9c9c", sage: "#c9a227", orion: "#9aa6b8",
  };
  const screen = screens[agent] ?? "#5b7bd5";
  keyboard(p, 0.22, 0.16, z);
  monitor(p, 1.35, 0.25, z, screen);
  if (agent === "axel") monitor(p, 0.98, 0.04, z, "#3a6fb0");
  if (agent === "kai") { monitor(p, 0.98, 0.04, z, "#14433f"); p.box(1.6, 0.55, 0.25, 0.3, z, 5, "#2c3440"); }
  if (agent === "luna") { p.box(0.85, 0.45, 0.45, 0.34, z, 1, "#2c3440", "#41495a"); paper(p, 0.04, 0.55, z, "#d0558f"); }
  if (agent === "leo") { paper(p, 0.85, 0.4, z, "#d9823b"); p.box(0.04, 0.6, 0.3, 0.22, z, 2, "#b8562f"); }
  if (agent === "nova") { paper(p, 0.85, 0.45, z, "#3f7fd0"); paper(p, 0.02, 0.55, z, "#3f7fd0"); }
  if (agent === "sage") { paper(p, 0.85, 0.45, z, "#2f9e62"); paper(p, 0.04, 0.55, z, "#c9a227"); }
  if (agent === "atlas") { paper(p, 0.82, 0.45, z, "#7c5cd6"); p.box(0.08, 0.55, 0.2, 0.2, z, 4, "#c9a227"); }
  if (agent === "orion") { p.box(0.9, 0.45, 0.3, 0.3, z, 3, "#dfe5ee"); paper(p, 0.06, 0.55, z, "#4a5262"); }
  mug(p, 1.9, 0.75, z, screen);
}

function plant(p: Painter, small: boolean) {
  p.box(0.3, 0.3, 0.4, 0.4, 0, small ? 6 : 9, "#b4643f");
  const [x, y] = iso(0.5, 0.5, small ? 8 : 11);
  const leaves = small
    ? [[0, -4, 4], [-4, -1, 3], [4, -2, 3]]
    : [[0, -15, 4], [-5, -9, 5], [5, -10, 5], [-2, -4, 4], [4, -2, 4], [1, -10, 5]];
  for (const [dx, dy, r] of leaves) {
    for (let row = -r!; row <= r!; row++) {
      const half = Math.round(Math.sqrt(r! * r! - row * row) * 0.9);
      p.rect(x + dx! - half, y + dy! + row, half * 2 + 1, 1, row < -1 ? shade(LEAF, 0.2) : row > 1 ? shade(LEAF, -0.25) : LEAF);
    }
  }
}

function shelf(p: Painter, w: number, variant?: string) {
  p.box(0.05, 0.1, w - 0.1, 0.45, 0, 30, DARK);
  const colors = variant === "lab" ? ["#dfe5ee", "#9aa6b8", "#6fb3c9"]
    : variant === "art" ? ["#d0558f", "#d9823b", "#c9a227", "#3f7fd0"] : ["#8a5cc7", "#3f7fd0", "#c9a227", "#b8562f", "#2f9e62"];
  for (const level of [6, 16, 25]) {
    p.line(iso(0.05, 0.55, level - 1), iso(w - 0.05, 0.55, level - 1), shade(DARK, 0.3));
    for (let i = 0; i < w * 9; i++) {
      if ((i * 7 + level) % 5 === 0) continue;
      const [sx, sy] = iso(0.12 + i / 10, 0.55, level);
      const h = 5 + ((i + level) % 3);
      p.rect(sx, sy - h, 2, h, colors[(i + level) % colors.length]!);
    }
  }
}

function board(p: Painter, w: number, chart: boolean) {
  for (const x of [0.15, w - 0.25]) p.box(x, 0.45, 0.1, 0.1, 0, 12, METAL);
  const [ax, ay] = iso(0.05, 0.5, 34);
  const [bx, by] = iso(w - 0.05, 0.5, 34);
  p.poly([[ax, ay], [bx, by], [bx, by + 24], [ax, ay + 24]], "#8b94a6");
  p.poly([[ax + 2, ay + 3], [bx - 2, by + 1], [bx - 2, by + 21], [ax + 2, ay + 23]], "#f1f3f7");
  const at = (t: number, down: number): [number, number] => [Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t + down)];
  if (chart) {
    [6, 9, 8, 12, 15].forEach((h, i) => {
      const [x, y] = at(0.14 + i * 0.16, 19);
      p.rect(x, y - h, 4, h, i === 4 ? "#2f9e62" : "#c9a227");
    });
    p.line(at(0.1, 14), at(0.45, 9), "#c04a4a");
    p.line(at(0.45, 9), at(0.9, 5), "#c04a4a");
  } else {
    for (const [t, down, color] of [[0.1, 6, "#3f7fd0"], [0.4, 9, "#d9823b"], [0.68, 5, "#2f9e62"], [0.25, 15, "#d0558f"]] as const) {
      const [x, y] = at(t, down);
      p.rect(x, y, 7, 5, color);
    }
    p.line(at(0.17, 11), at(0.3, 15), "#4a5262");
    p.line(at(0.47, 12), at(0.7, 9), "#4a5262");
  }
}

function rack(p: Painter, scanner: boolean) {
  p.box(0.15, 0.2, 0.7, 0.55, 0, 32, scanner ? "#c9d0da" : "#2a303c");
  for (let level = 5; level < 30; level += 6) {
    p.line(iso(0.2, 0.75, level), iso(0.8, 0.75, level), scanner ? "#8b94a6" : "#4a5262");
    const [x, y] = iso(0.28, 0.75, level + 3);
    p.rect(x, y, 2, 1, level % 12 === 5 ? "#3ee08a" : "#38bdf8");
    p.rect(x + 4, y + 2, 2, 1, "#f5b83d");
  }
  if (scanner) p.flat(0.25, 0.3, 0.5, 0.35, 33, "#38bdf8");
}

function chair(p: Painter, agent?: string) {
  const color = agent === "atlas" ? "#4b3b7a" : agent === "orion" ? "#8b94a6" : "#39455c";
  p.box(0.44, 0.44, 0.12, 0.12, 0, 6, METAL);
  p.box(0.25, 0.3, 0.5, 0.5, 6, 2, color);
  p.box(0.25, 0.22, 0.5, 0.12, 8, 14, color);
}

type Draw = (p: Painter, item: Furniture) => void;
const DRAW: Record<FurnitureKind, Draw> = {
  desk: (p, f) => desk(p, f, WOOD),
  directorDesk: (p, f) => desk(p, f, DARK),
  labBench: (p, f) => desk(p, f, "#c4ccd8"),
  chair: (p, f) => chair(p, f.variant),
  plant: (p, f) => plant(p, f.variant === "small"),
  shelf: (p, f) => shelf(p, f.w, f.variant),
  whiteboard: (p, f) => board(p, f.w, false),
  chartBoard: (p, f) => board(p, f.w, true),
  rack: (p, f) => rack(p, f.variant === "scanner"),
  lamp: (p) => {
    p.box(0.35, 0.35, 0.3, 0.3, 0, 2, METAL);
    p.box(0.47, 0.47, 0.06, 0.06, 2, 28, METAL);
    p.box(0.28, 0.28, 0.44, 0.44, 29, 8, "#f2c879", "#fff0c8");
  },
  meetingTable: (p) => {
    for (const x of [0.4, 2.4]) p.box(x, 0.85, 0.2, 0.3, 0, 9, METAL);
    p.box(0.1, 0.15, 2.8, 1.7, 9, 3, WOOD);
    paper(p, 0.6, 0.5, 12, "#7c5cd6");
    paper(p, 1.9, 1.1, 12, "#3f7fd0");
    p.box(1.35, 0.8, 0.3, 0.3, 12, 2, "#2a303c");
  },
  counter: (p, f) => {
    p.box(0, 0.1, f.w, 0.75, 0, 14, DARK, "#d8c8ae");
    p.box(0.25, 0.25, 0.6, 0.4, 14, 13, "#b23f3f");
    const [x, y] = iso(0.55, 0.65, 24);
    p.rect(x - 3, y, 6, 3, "#dfe5ee");
    mug(p, 0.6, 0.72, 15, "#eee9dc");
    mug(p, 1.5, 0.5, 14, "#38bdf8");
    mug(p, 1.85, 0.5, 14, "#c9a227");
    p.box(2.3, 0.3, 0.45, 0.4, 14, 5, "#8a5a33", "#e2b36b");
  },
  cafeTable: (p) => {
    p.box(0.44, 0.44, 0.12, 0.12, 0, 10, METAL);
    p.box(0.15, 0.15, 0.7, 0.7, 10, 2, "#d8c8ae");
    mug(p, 0.5, 0.55, 12, "#b23f3f");
  },
  stool: (p) => {
    p.box(0.44, 0.44, 0.12, 0.12, 0, 6, METAL);
    p.box(0.3, 0.3, 0.4, 0.4, 6, 3, "#8a4f34");
  },
  sofa: (p, f) => {
    const c = "#3f7a86";
    p.box(0.05, 0.05, f.w - 0.1, 0.28, 0, 18, c);
    p.box(0.05, 0.33, f.w - 0.1, 0.6, 0, 8, c);
    for (let i = 0; i < 3; i++) p.box(0.3 + i * 0.82, 0.36, 0.72, 0.52, 8, 2, shade(c, 0.12));
    for (const x of [0.02, f.w - 0.27]) p.box(x, 0.2, 0.25, 0.75, 0, 13, shade(c, -0.1));
    p.box(0.45, 0.34, 0.4, 0.18, 10, 7, "#e2b36b");
  },
  coffeeTable: (p) => {
    p.box(0.2, 0.25, 0.6, 0.5, 0, 5, DARK);
    paper(p, 0.3, 0.3, 5, "#b8562f");
  },
  glass: (p) => {
    p.ctx.globalAlpha = 0.32;
    p.box(0, 0.86, 1, 0.1, 0, 24, "#9fd3e6");
    p.ctx.globalAlpha = 1;
    p.line(iso(0, 0.96, 24), iso(1, 0.96, 24), "#d7f1fb");
    p.box(0, 0.86, 0.06, 0.1, 0, 24, METAL);
  },
};

function desk(p: Painter, f: Furniture, color: string) {
  for (const x of [0.1, 1.75]) p.box(x, 0.2, 0.15, 0.6, 0, 10, shade(color, -0.35));
  p.box(0, 0.05, 2, 0.9, 10, 2, color);
  deskTop(p, f.variant ?? "", 12);
}

/** El vidrio de orientación vertical se dibuja girado. */
export function furnitureSprite(item: Furniture): { canvas: HTMLCanvasElement; x: number; y: number } {
  const height = 48;
  const p = new Painter((item.w + item.d) * TW + 8, (item.w + item.d) * TH + height + 8, item.d * TW + 4, height + 4);
  if (item.kind === "glass" && item.x % 8 === 7) {
    p.ctx.globalAlpha = 0.32;
    p.box(0.86, 0, 0.1, 1, 0, 24, "#9fd3e6");
    p.ctx.globalAlpha = 1;
    p.line(iso(0.96, 0, 24), iso(0.96, 1, 24), "#d7f1fb");
  } else {
    DRAW[item.kind](p, item);
  }
  const [x, y] = iso(item.x, item.y);
  return { canvas: p.canvas, x: x - p.ox, y: y - p.oy };
}
