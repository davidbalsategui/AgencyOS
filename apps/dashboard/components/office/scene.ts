// Escena PixiJS: capas, profundidad, cámara y movimiento de personajes. No conoce el origen de los datos.
import "pixi.js/unsafe-eval"; // La política CSP del panel no permite eval.
import { Application, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { OfficeAgent } from "@/lib/office-types";
import {
  activityOf, AMBIENT_SPOTS, celebrates, findPath, FURNITURE, STATIONS, type Tile,
} from "@/lib/office/world";
import { type Badge, badgeCanvas, characterCanvas, FEET, type Pose } from "./characters";
import { furnitureSprite } from "./furniture";
import { iso } from "./pixel";
import { BOUNDS, roomCanvas } from "./room";

interface Actor {
  id: string;
  data: OfficeAgent;
  sprite: Sprite;
  badge: Sprite;
  label: Container;
  tile: [number, number];
  path: Tile[];
  away: boolean;
  wait: number;
  phase: number;
  cheer: number;
  completed: number;
}

export interface Scene {
  update(agents: OfficeAgent[]): void;
  select(id: string | null): void;
  configure(options: { reducedMotion: boolean; showLabels: boolean }): void;
  zoom(factor: number): void;
  pan(dx: number, dy: number): void;
  fit(): void;
  destroy(): void;
}

export async function createScene(host: HTMLElement, onSelect: (id: string) => void): Promise<Scene> {
  const app = new Application();
  await app.init({ background: "#14121f", antialias: false, resizeTo: host, preference: "webgl" });
  app.ticker.maxFPS = 30;
  host.appendChild(app.canvas);
  app.canvas.style.display = "block";
  app.canvas.setAttribute("aria-hidden", "true");

  const textures = new Map<string, Texture>();
  const texture = (key: string, draw: () => HTMLCanvasElement): Texture => {
    let found = textures.get(key);
    if (!found) {
      found = Texture.from(draw());
      found.source.scaleMode = "nearest";
      textures.set(key, found);
    }
    return found;
  };

  const world = new Container();
  const objects = new Container({ sortableChildren: true });
  const labels = new Container();
  // Flecha sobre la cabeza: nada del mobiliario la tapa.
  const marker = new Graphics().poly([-5, -7, 5, -7, 0, 0]).fill(0xffffff).stroke({ width: 1, color: 0x14121f });
  marker.visible = false;
  const room = new Sprite(texture("room", roomCanvas));
  room.position.set(BOUNDS.x, BOUNDS.y);
  world.addChild(room, objects);
  app.stage.addChild(world, labels);

  FURNITURE.forEach((item, i) => {
    const art = furnitureSprite(item);
    const sprite = new Sprite(texture(`f${i}`, () => art.canvas));
    sprite.position.set(art.x, art.y);
    sprite.zIndex = item.x + item.y + (item.w + item.d) / 2;
    objects.addChild(sprite);
  });
  marker.zIndex = 101;
  objects.addChild(marker);

  const actors = new Map<string, Actor>();
  let selected: string | null = null;
  let reducedMotion = false;
  let showLabels = true;
  let clock = 0;
  let zoomed = false;

  function makeActor(data: OfficeAgent): Actor {
    const seat = STATIONS[data.id]!.seat;
    const sprite = new Sprite();
    sprite.anchor.set(FEET[0] / 20, FEET[1] / 34);
    sprite.eventMode = "static";
    sprite.cursor = "pointer";
    sprite.on("pointertap", () => onSelect(data.id));
    const badge = new Sprite();
    badge.anchor.set(0.5, 1);
    const label = new Container();
    const text = new Text({ text: data.name, style: { fontFamily: "Inter Variable, system-ui", fontSize: 12, fontWeight: "600", fill: 0xffffff } });
    text.anchor.set(0.5);
    const plate = new Graphics().roundRect(-text.width / 2 - 6, -9, text.width + 12, 18, 4).fill({ color: 0x14121f, alpha: 0.85 });
    label.addChild(plate, text);
    objects.addChild(sprite, badge);
    labels.addChild(label);
    return {
      id: data.id, data, sprite, badge, label, tile: [seat[0], seat[1]], path: [], away: false,
      wait: 6 + actors.size * 3.7, phase: actors.size * 0.71, cheer: 0, completed: data.completed,
    };
  }

  /** Pasea solo quien no tiene tarea; Orion es externo y permanece en su puesto. */
  function plan(actor: Actor, seconds: number) {
    const seat = STATIONS[actor.id]!.seat;
    const idle = activityOf(actor.data.status) === "idle";
    const from: Tile = [Math.round(actor.tile[0]), Math.round(actor.tile[1])];
    if (!idle && actor.away) {
      actor.path = findPath(from, seat).slice(1);
      actor.away = false;
      return;
    }
    if (!idle || actor.id === "orion" || actor.path.length) return;
    actor.wait -= seconds;
    if (actor.wait > 0) return;
    const taken = new Set([...actors.values()].filter((a) => a !== actor && a.away).map((a) => String(a.path.at(-1) ?? a.tile)));
    const spots = AMBIENT_SPOTS.filter((s) => !taken.has(String(s)));
    const target = actor.away ? seat : spots[Math.floor(Math.random() * spots.length)]!;
    actor.path = findPath(from, target).slice(1);
    actor.away = !actor.away;
    actor.wait = actor.away ? 8 + Math.random() * 8 : 15 + Math.random() * 30;
  }

  function move(actor: Actor, seconds: number): [number, number] {
    const next = actor.path[0];
    if (!next) return [0, 0];
    const dx = next[0] - actor.tile[0];
    const dy = next[1] - actor.tile[1];
    const distance = Math.hypot(dx, dy);
    const stride = seconds * 2.4;
    if (distance <= stride) {
      actor.tile = [next[0], next[1]];
      actor.path.shift();
    } else {
      actor.tile = [actor.tile[0] + (dx / distance) * stride, actor.tile[1] + (dy / distance) * stride];
    }
    return [dx, dy];
  }

  function draw(actor: Actor, seconds: number) {
    if (reducedMotion) {
      // Sin movimiento: cada agente en su puesto, con la postura que indica su estado.
      const seat = STATIONS[actor.id]!.seat;
      actor.tile = [seat[0], seat[1]];
      actor.path = [];
      actor.away = false;
      actor.cheer = 0;
    } else {
      plan(actor, seconds);
    }
    const [dx, dy] = reducedMotion ? [0, 0] : move(actor, seconds);
    const walking = dx !== 0 || dy !== 0;
    const activity = activityOf(actor.data.status);
    const seated = !walking && !actor.away;
    const t = clock + actor.phase;
    let pose: Pose = "stand";
    if (walking) {
      const away = dx < 0 || dy < 0;
      const frame = Math.floor(t * 6) % 2 ? "A" : "B";
      pose = away ? `backWalk${frame}` : `walk${frame}`;
    } else if (actor.cheer > 0) {
      pose = "cheer";
      actor.cheer -= seconds;
    } else if (seated) {
      pose = activity === "working" ? (reducedMotion || Math.floor(t * 4) % 2 ? "typeA" : "typeB")
        : activity === "reviewing" ? "read" : "sit";
    }
    // Trabajando, de vez en cuando levanta la vista hacia el monitor.
    if (pose.startsWith("type") && !reducedMotion && t % 7 < 1.2) pose = "sit";
    const blink = !reducedMotion && t % 4.3 < 0.15;
    actor.sprite.texture = texture(`${actor.id}-${pose}-${blink}`, () => characterCanvas(actor.id, pose, blink));
    actor.sprite.scale.x = walking && dx - dy < 0 ? -1 : 1;
    const [x, y] = iso(actor.tile[0] + 0.5, actor.tile[1] + 0.5, seated ? 5 : 0);
    const breathe = !reducedMotion && !walking && t % 3 < 1.5 ? 1 : 0;
    actor.sprite.position.set(x, y - breathe);
    actor.sprite.zIndex = actor.tile[0] + actor.tile[1] + 1.05;

    const kind: Badge | null = actor.cheer > 0 ? "done" : activity === "idle" ? null : activity;
    actor.badge.visible = kind !== null;
    if (kind) actor.badge.texture = texture(`badge-${kind}`, () => badgeCanvas(kind));
    // El nombre va sobre la cabeza y el estado encima del nombre, sin tapar la mesa.
    const labelled = showLabels || selected === actor.id;
    const lift = labelled ? 20 / world.scale.y : 0;
    actor.badge.position.set(x, y - 33 - lift);
    actor.badge.zIndex = 100;

    actor.label.visible = labelled;
    actor.label.position.set(world.x + x * world.scale.x, world.y + (y - 33) * world.scale.y - 9);
    if (selected === actor.id) {
      marker.position.set(x, y - 34 - lift - (kind ? 15 : 0));
    }
  }

  function frame(seconds: number) {
    clock += seconds;
    marker.visible = selected !== null && actors.has(selected);
    for (const actor of actors.values()) draw(actor, seconds);
  }

  const refresh = () => {
    frame(0);
    app.render();
  };

  function fit() {
    zoomed = false;
    const scale = Math.min(app.screen.width / BOUNDS.width, app.screen.height / BOUNDS.height);
    world.scale.set(scale);
    world.position.set(
      (app.screen.width - BOUNDS.width * scale) / 2 - BOUNDS.x * scale,
      (app.screen.height - BOUNDS.height * scale) / 2 - BOUNDS.y * scale,
    );
    refresh();
  }

  function zoom(factor: number, cx = app.screen.width / 2, cy = app.screen.height / 2) {
    const scale = Math.min(Math.max(world.scale.x * factor, 0.4), 6);
    const ratio = scale / world.scale.x;
    world.position.set(cx - (cx - world.x) * ratio, cy - (cy - world.y) * ratio);
    world.scale.set(scale);
    zoomed = true;
    refresh();
  }

  function pan(dx: number, dy: number) {
    world.x += dx;
    world.y += dy;
    zoomed = true;
    refresh();
  }

  let drag: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; };
  const onMove = (e: PointerEvent) => {
    if (!drag || !e.buttons) return;
    pan(e.clientX - drag.x, e.clientY - drag.y);
    drag = { x: e.clientX, y: e.clientY };
  };
  const onUp = () => { drag = null; };
  // La rueda solo amplía con Ctrl para no secuestrar el desplazamiento de la página.
  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const box = app.canvas.getBoundingClientRect();
    zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - box.left, e.clientY - box.top);
  };
  const run = () => {
    if (reducedMotion || document.hidden) app.ticker.stop();
    else app.ticker.start();
  };
  app.canvas.addEventListener("pointerdown", onDown);
  app.canvas.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  app.canvas.addEventListener("wheel", onWheel, { passive: false });
  document.addEventListener("visibilitychange", run);
  const observer = new ResizeObserver(() => {
    app.resize();
    if (zoomed) refresh();
    else fit();
  });
  observer.observe(host);
  app.ticker.add((ticker) => frame(Math.min(ticker.deltaMS / 1000, 0.1)));
  fit();

  return {
    update(agents) {
      for (const data of agents) {
        if (!STATIONS[data.id]) continue;
        let actor = actors.get(data.id);
        if (!actor) actors.set(data.id, (actor = makeActor(data)));
        if (celebrates(actor.completed, data.completed)) actor.cheer = 4;
        actor.completed = data.completed;
        actor.data = data;
      }
      refresh();
    },
    select(id) {
      selected = id;
      refresh();
    },
    configure(options) {
      reducedMotion = options.reducedMotion;
      showLabels = options.showLabels;
      run();
      refresh();
    },
    zoom,
    pan,
    fit,
    destroy() {
      observer.disconnect();
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("visibilitychange", run);
      app.canvas.removeEventListener("pointerdown", onDown);
      app.canvas.removeEventListener("pointermove", onMove);
      app.canvas.removeEventListener("wheel", onWheel);
      app.destroy(true, { children: true });
      for (const item of textures.values()) item.destroy(true);
      textures.clear();
    },
  };
}
