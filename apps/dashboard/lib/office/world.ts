// Mapa de la oficina y comportamiento de los personajes. Sin dibujo ni React: se prueba en Node.
export const WIDTH = 23;
export const HEIGHT = 17;

export type Tile = readonly [number, number];
export type FurnitureKind =
  | "desk" | "directorDesk" | "labBench" | "chair" | "plant" | "shelf" | "whiteboard" | "chartBoard" | "rack"
  | "lamp" | "meetingTable" | "counter" | "cafeTable" | "stool" | "sofa" | "coffeeTable" | "glass";

export interface Furniture { kind: FurnitureKind; x: number; y: number; w: number; d: number; variant?: string }
export interface Zone { id: string; name: string; x: number; y: number; rug: string; floor: string }

const zone = (id: string, name: string, col: number, row: number, rug: string, floor = "wood"): Zone =>
  ({ id, name, x: col * 8, y: row * 6, rug, floor });

export const ZONES: Zone[] = [
  zone("atlas", "Dirección", 0, 0, "#3b3a6b"),
  zone("nova", "Estrategia", 1, 0, "#2f5578"),
  zone("creative", "Creatividad", 2, 0, "#7a3b5c"),
  zone("dev", "Desarrollo", 0, 1, "#2e5a4a"),
  zone("sage", "SEO", 1, 1, "#8a6a26"),
  zone("orion", "Calidad", 2, 1, "#56606e", "tile"),
  zone("meeting", "Reuniones", 0, 2, "#4a3f5e"),
  zone("cafe", "Café", 1, 2, "#8a4f34", "tile"),
  zone("rest", "Descanso", 2, 2, "#35606a"),
];

export const FURNITURE: Furniture[] = [];
export const STATIONS: Record<string, { seat: Tile }> = {};

function add(zoneId: string, kind: FurnitureKind, x: number, y: number, w = 1, d = 1, variant?: string) {
  const z = ZONES.find((item) => item.id === zoneId)!;
  FURNITURE.push({ kind, x: z.x + x, y: z.y + y, w, d, variant });
}

/** Puesto: silla detrás de la mesa, de modo que el agente queda de cara a la cámara. */
function station(agent: string, zoneId: string, x: number, y: number, kind: FurnitureKind = "desk") {
  const z = ZONES.find((item) => item.id === zoneId)!;
  add(zoneId, "chair", x, y, 1, 1, agent);
  add(zoneId, kind, x, y + 1, 2, 1, agent);
  STATIONS[agent] = { seat: [z.x + x, z.y + y] };
}

station("atlas", "atlas", 3, 1, "directorDesk");
add("atlas", "shelf", 0, 0, 2, 1);
add("atlas", "plant", 6, 0);
add("atlas", "lamp", 0, 3);
add("atlas", "plant", 6, 4, 1, 1, "small");

station("nova", "nova", 4, 2);
add("nova", "whiteboard", 1, 0, 3, 1);
add("nova", "plant", 0, 3);
add("nova", "plant", 6, 0, 1, 1, "small");

station("luna", "creative", 1, 1);
station("leo", "creative", 4, 2);
add("creative", "lamp", 6, 0);
add("creative", "plant", 0, 4);
add("creative", "shelf", 3, 0, 2, 1, "art");

station("axel", "dev", 1, 1);
station("kai", "dev", 4, 2);
add("dev", "rack", 6, 0);
add("dev", "rack", 5, 0);
add("dev", "plant", 0, 4);

station("sage", "sage", 3, 1);
add("sage", "chartBoard", 1, 0, 3, 1);
add("sage", "plant", 6, 3);
add("sage", "shelf", 5, 0, 2, 1);

station("orion", "orion", 3, 1, "labBench");
add("orion", "rack", 6, 0, 1, 1, "scanner");
add("orion", "shelf", 0, 0, 2, 1, "lab");
add("orion", "plant", 6, 4, 1, 1, "small");

add("meeting", "meetingTable", 2, 1, 3, 2);
for (const [x, y] of [[2, 0], [4, 0], [2, 3], [4, 3]]) add("meeting", "stool", x!, y!);
add("meeting", "plant", 0, 4);
for (const x of [0, 1, 2, 3]) add("meeting", "glass", x, -1);
for (const y of [0, 1, 2]) add("meeting", "glass", 7, y);

add("cafe", "counter", 1, 0, 3, 1);
add("cafe", "cafeTable", 1, 3);
add("cafe", "stool", 0, 3);
add("cafe", "stool", 2, 3);
add("cafe", "cafeTable", 5, 2);
add("cafe", "stool", 4, 2);
add("cafe", "plant", 6, 0);
add("cafe", "plant", 6, 4, 1, 1, "small");

add("rest", "sofa", 2, 1, 3, 1);
add("rest", "coffeeTable", 3, 3);
add("rest", "plant", 6, 0);
add("rest", "lamp", 0, 1);
add("rest", "shelf", 4, 4, 2, 1);

/** Lugares de descanso a los que se acerca un agente sin tarea. */
export const AMBIENT_SPOTS: Tile[] = [[9, 13], [11, 13], [13, 15], [18, 14], [20, 14], [7, 5], [15, 5], [15, 11]];

const key = (x: number, y: number) => y * WIDTH + x;
const BLOCKED = new Set<number>();
for (const item of FURNITURE) {
  if (item.kind === "stool") continue;
  for (let x = item.x; x < item.x + item.w; x++) {
    for (let y = item.y; y < item.y + item.d; y++) BLOCKED.add(key(x, y));
  }
}

export const isWalkable = (x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT && !BLOCKED.has(key(x, y));

/** Camino en cuadrícula (BFS). El destino puede ser una silla; el resto del mobiliario no se atraviesa. */
export function findPath(from: Tile, to: Tile): Tile[] {
  const goal = key(...to);
  const previous = new Map<number, number>([[key(...from), -1]]);
  const queue: Tile[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    if (key(x, y) === goal) {
      const path: Tile[] = [];
      for (let k = goal; k !== -1; k = previous.get(k)!) path.unshift([k % WIDTH, Math.floor(k / WIDTH)]);
      return path;
    }
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const nx = x + dx!;
      const ny = y + dy!;
      if (nx < 0 || ny < 0 || nx >= WIDTH || ny >= HEIGHT) continue;
      const next = key(nx, ny);
      if (previous.has(next) || (next !== goal && !isWalkable(nx, ny))) continue;
      previous.set(next, key(x, y));
      queue.push([nx, ny]);
    }
  }
  return [];
}

export type Activity = "working" | "reviewing" | "waiting" | "blocked" | "idle";

/** El estado declarado u observado decide la animación; sin señal no se finge trabajo. */
export function activityOf(status: string): Activity {
  if (status === "working") return "working";
  if (status === "reviewing") return "reviewing";
  if (status === "waiting" || status === "assigned") return "waiting";
  if (status === "blocked" || status === "failed") return "blocked";
  return "idle";
}

/** Solo celebra cuando aparece una tarea completada nueva. */
export const celebrates = (before: number | undefined, after: number): boolean => before !== undefined && after > before;
