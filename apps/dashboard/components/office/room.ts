// Fondo fijo: suelo, alfombras, paredes, ventanas, cuadros, rótulo, sombras y luz cálida.
import { FURNITURE, HEIGHT, WIDTH, ZONES } from "@/lib/office/world";
import { iso, Painter, type Point, shade, TH, TW } from "./pixel";

export const WALL = 56;
export const BOUNDS = { x: -HEIGHT * TW - 8, y: -WALL - 8, width: (WIDTH + HEIGHT) * TW + 16, height: (WIDTH + HEIGHT) * TH + WALL + 20 };

const FONT: Record<string, string> = {
  A: "010101111101101", G: "011100101101011", E: "111100110100111", N: "101111111111101",
  C: "011100100100011", Y: "101101010010010", O: "010101101101010", S: "011100010001110",
};

export function roomCanvas(): HTMLCanvasElement {
  const p = new Painter(BOUNDS.width, BOUNDS.height, -BOUNDS.x, -BOUNDS.y);

  // Zócalo exterior.
  p.poly([iso(0, HEIGHT), iso(WIDTH, HEIGHT), iso(WIDTH, HEIGHT, -8), iso(0, HEIGHT, -8)], "#3a2a22");
  p.poly([iso(WIDTH, 0), iso(WIDTH, HEIGHT), iso(WIDTH, HEIGHT, -8), iso(WIDTH, 0, -8)], "#2b1f19");

  const woods = ["#b98555", "#b07d4e", "#c08e5d", "#a97648"];
  for (let x = 0; x < WIDTH; x++) {
    for (let y = 0; y < HEIGHT; y++) {
      const room = ZONES.find((z) => x >= z.x && x < z.x + 7 && y >= z.y && y < z.y + 5);
      if (room?.floor === "tile") {
        p.flat(x, y, 1, 1, 0, (x + y) % 2 ? "#b9bcc4" : "#c9ccd2");
      } else {
        for (let plank = 0; plank < 4; plank++) p.flat(x, y + plank / 4, 1, 0.25, 0, woods[(x * 3 + y * 5 + plank * (x + 2)) % 4]!);
        p.line(iso(x + ((y % 2) + 1) / 3, y), iso(x + ((y % 2) + 1) / 3, y + 0.25), "#8a5d38");
      }
    }
  }

  // Alfombras de cada zona.
  for (const z of ZONES) {
    if (z.floor === "tile") {
      p.ctx.globalAlpha = 0.45;
      p.flat(z.x + 0.6, z.y + 0.6, 5.8, 3.8, 0, z.rug);
      p.ctx.globalAlpha = 1;
      continue;
    }
    p.flat(z.x + 0.5, z.y + 0.5, 6, 4, 0, shade(z.rug, 0.28));
    p.flat(z.x + 0.7, z.y + 0.7, 5.6, 3.6, 0, z.rug);
    p.flat(z.x + 1.1, z.y + 1.1, 4.8, 2.8, 0, shade(z.rug, 0.07));
  }

  // Sombras bajo los muebles.
  p.ctx.globalAlpha = 0.2;
  for (const f of FURNITURE) {
    if (f.kind !== "glass") p.flat(f.x + 0.2, f.y + 0.3, f.w - 0.05, f.d - 0.1, 0, "#140c08");
  }
  p.ctx.globalAlpha = 1;

  // Paredes: izquierda (x = 0) y fondo (y = 0).
  p.poly([iso(0, 0, WALL), iso(0, HEIGHT, WALL), iso(0, HEIGHT), iso(0, 0)], "#6b6480");
  p.poly([iso(0, 0, WALL), iso(WIDTH, 0, WALL), iso(WIDTH, 0), iso(0, 0)], "#827a99");
  p.poly([iso(-0.3, -0.3, WALL), iso(WIDTH, -0.3, WALL), iso(WIDTH, 0, WALL), iso(0, 0, WALL)], "#a9a2bd");
  p.poly([iso(-0.3, -0.3, WALL), iso(0, 0, WALL), iso(0, HEIGHT, WALL), iso(-0.3, HEIGHT, WALL)], "#958ea9");
  p.line(iso(0, 0, 4), iso(WIDTH, 0, 4), "#4d4660");
  p.line(iso(0, 0, 4), iso(0, HEIGHT, 4), "#3f394f");

  const panel = (side: "back" | "left", at: number, length: number, z: number, h: number, color: string) => {
    const point = (t: number, height: number): Point => (side === "back" ? iso(t, 0, height) : iso(0, t, height));
    p.poly([point(at, z + h), point(at + length, z + h), point(at + length, z), point(at, z)], color);
    return point;
  };

  for (const [side, at] of [["back", 2], ["back", 10], ["back", 20], ["left", 1.5], ["left", 7.5], ["left", 13.5]] as const) {
    panel(side, at - 0.12, 2.74, 14, 32, "#e9dfd0");
    const point = panel(side, at, 2.5, 16, 28, "#8ec5e8");
    panel(side, at, 2.5, 16, 10, "#bfe0f2");
    panel(side, at + 0.3, 0.7, 16, 7, "#5f7f9e");
    panel(side, at + 1.3, 0.9, 16, 12, "#6d8fae");
    p.line(point(at + 1.25, 16), point(at + 1.25, 44), "#e9dfd0");
    p.line(point(at, 30), point(at + 2.5, 30), "#e9dfd0");
    // Luz cálida que entra por la ventana.
    p.ctx.globalAlpha = 0.12;
    if (side === "back") p.poly([iso(at, 0), iso(at + 2.5, 0), iso(at + 4, 3), iso(at + 1.5, 3)], "#ffd99a");
    else p.poly([iso(0, at), iso(0, at + 2.5), iso(3, at + 4), iso(3, at + 1.5)], "#ffd99a");
    p.ctx.globalAlpha = 1;
  }

  for (const [at, color] of [[6.2, "#d0558f"], [7.3, "#c9a227"], [23 - 8.2, "#2f9e62"]] as const) {
    panel("back", at, 0.8, 24, 18, "#2b2440");
    panel("back", at + 0.1, 0.6, 26, 14, color);
    panel("back", at + 0.2, 0.25, 27, 6, "#f1e7d8");
  }

  // Rótulo AgencyOS en la pared del fondo, siguiendo la inclinación.
  panel("back", 13.1, 3.7, 27, 19, "#1d1830");
  "AGENCYOS".split("").forEach((letter, i) => {
    const bits = FONT[letter]!;
    for (let b = 0; b < 15; b++) {
      if (bits[b] !== "1") continue;
      const col = i * 7 + (b % 3) * 2;
      const [x, y] = iso(13.25, 0, 42);
      p.rect(x + col, y + Math.floor(col / 2) + Math.floor(b / 3) * 2, 2, 2, i < 6 ? "#f4f1ff" : "#b79cff");
    }
  });
  return p.canvas;
}
