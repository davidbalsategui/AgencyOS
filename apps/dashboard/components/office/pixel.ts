// Primitivas de pixel art sobre canvas 2D: rellenos por líneas de píxeles, sin suavizado.
export const TW = 16; // semiancho de baldosa
export const TH = 8; // semialto de baldosa

export type Point = [number, number];
export const iso = (x: number, y: number, z = 0): Point => [Math.round((x - y) * TW), Math.round((x + y) * TH - z)];

export function shade(hex: string, factor: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const c = (n >> shift) & 255;
    return Math.round(factor > 0 ? c + (255 - c) * factor : c * (1 + factor));
  };
  return `#${[16, 8, 0].map((s) => channel(s).toString(16).padStart(2, "0")).join("")}`;
}

export class Painter {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly ox: number;
  readonly oy: number;

  /** ox, oy: posición en el lienzo del origen de coordenadas. */
  constructor(width: number, height: number, ox: number, oy: number) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext("2d")!;
    this.ox = ox;
    this.oy = oy;
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x + this.ox), Math.round(y + this.oy), Math.round(w), Math.round(h));
  }

  poly(points: Point[], color: string): void {
    const ys = points.map((p) => p[1]);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const cuts: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [x1, y1] = points[i]!;
        const [x2, y2] = points[(i + 1) % points.length]!;
        if ((y1 <= y + 0.5 && y2 > y + 0.5) || (y2 <= y + 0.5 && y1 > y + 0.5)) {
          cuts.push(x1 + ((y + 0.5 - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        this.rect(Math.round(cuts[i]!), y, Math.round(cuts[i + 1]!) - Math.round(cuts[i]!), 1, color);
      }
    }
  }

  line(a: Point, b: Point, color: string): void {
    const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
    for (let i = 0; i <= steps; i++) {
      this.rect(Math.round(a[0] + ((b[0] - a[0]) * i) / steps), Math.round(a[1] + ((b[1] - a[1]) * i) / steps), 1, 1, color);
    }
  }

  /** Cara superior de un rectángulo de baldosas a altura z. */
  flat(x: number, y: number, w: number, d: number, z: number, color: string): void {
    this.poly([iso(x, y, z), iso(x + w, y, z), iso(x + w, y + d, z), iso(x, y + d, z)], color);
  }

  /** Prisma isométrico: tres caras y aristas iluminadas. */
  box(x: number, y: number, w: number, d: number, z: number, h: number, color: string, top = shade(color, 0.18)): void {
    const t = z + h;
    this.poly([iso(x, y + d, t), iso(x + w, y + d, t), iso(x + w, y + d, z), iso(x, y + d, z)], shade(color, -0.18));
    this.poly([iso(x + w, y, t), iso(x + w, y + d, t), iso(x + w, y + d, z), iso(x + w, y, z)], shade(color, -0.36));
    this.flat(x, y, w, d, t, top);
    this.line(iso(x, y + d, t), iso(x + w, y + d, t), shade(top, 0.22));
    this.line(iso(x + w, y, t), iso(x + w, y + d, t), shade(top, 0.08));
  }
}
