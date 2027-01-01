import type { DoorId, Job, LayerSpec, Manifest, SceneSpec, View, Walker } from "../../contracts";

import { stations } from "./brief";
import relay from "./art/relay.webp?url";
import uplink from "./art/uplink.webp?url";
import cooler from "./art/cooler.webp?url";

const GROUND = 724;
const GAP = 560;
const EDGE = 620;
const C = { night: "#070f23", far: "#163654", mid: "#0b203e", deck: "#12253e", line: "#4b3f96", text: "#efecfa", cyan: "#35e8d8", rose: "#ff5c9c", amber: "#ffb347", violet: "#9d7bff" };
const FONT = '"Bahnschrift", "DIN Alternate", "Roboto Condensed", "Avenir Next Condensed", sans-serif';

export interface Place { id: string; x: number; label: string; door?: DoorId }
export interface Shown { lit: Set<DoorId>; done: Set<DoorId>; target: DoorId | null; outcome: string | null }

/** Lays the deck out around the board: first job to the right, second to the left, third further right. */
export function placesFor(jobs: readonly Job[], manifest: Manifest): Place[] {
  const bays = (job: Job | undefined) => (job?.steps ?? []).map((step) => step.door);
  const order = [...bays(jobs[1]).reverse(), "board", "chart", ...bays(jobs[0]), ...jobs.slice(2).flatMap(bays)];
  return order.map((id, i) => {
    const x = EDGE + i * GAP;
    if (id === "board") return { id, x, label: "Job board" };
    if (id === "chart") return { id, x, label: "Chart of lit doors" };
    return { id: `bay-${id}`, x, door: id, label: `Door ${id}, ${stations[id]?.[0] ?? manifest.doors.find((d) => d.id === id)!.name}` };
  });
}

function random(seed: number): () => number {
  let n = seed;
  return () => (n = (n * 1664525 + 1013904223) >>> 0) / 4294967296;
}
function bake(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void, scale = 1): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  paint(g);
  return canvas;
}
function cut(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number): void {
  g.beginPath();
  g.moveTo(x, y + h); g.lineTo(x, y + c); g.lineTo(x + c, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h);
  g.closePath();
}

interface Pane { x: number; y: number; w: number; h: number; rank: number; color: string }
interface City { width: number; towers: HTMLCanvasElement; panes: Pane[]; lights: HTMLCanvasElement }

/** One strip of skyline that repeats sideways. Each window has a rank, so a share of them can go dark in a fixed order. */
function city(seed: number, width: number, body: string, edge: string, low: number, high: number, pane: number): City {
  const rnd = random(seed), panes: Pane[] = [];
  const towers = bake(width, GROUND, (g) => {
    for (let x = 0; x < width - 40;) {
      const w = Math.min(width - x, 56 + rnd() * 96), top = low + rnd() * (high - low), crown = rnd();
      g.fillStyle = body;
      g.fillRect(x, top, w, GROUND - top);
      if (crown < 0.3) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + w * 0.7, top - 34); g.lineTo(x + w, top); g.fill(); }
      else if (crown < 0.55) g.fillRect(x + w * 0.3, top - 24, w * 0.4, 24);
      if (crown > 0.8) { g.fillRect(x + w / 2 - 1.5, top - 62, 3, 62); g.fillStyle = C.rose; g.fillRect(x + w / 2 - 3, top - 66, 6, 6); }
      g.fillStyle = edge;
      g.fillRect(x, top, 2, GROUND - top);
      const tint = rnd() < 0.24 ? "#e7ac79" : rnd() < 0.6 ? "#3ab5c2" : "#7ba5d4";
      // A stepped service core and a shaded return give each block a second face.
      const side = Math.round(w * 0.18);
      g.fillStyle = "#07091f59"; g.fillRect(x + w - side, top, side, GROUND - top);
      g.fillStyle = edge; g.fillRect(x + w - side, top, 1, GROUND - top);
      if (crown < 0.45) {
        g.fillStyle = body; g.fillRect(x + w * 0.23, top - 44, w * 0.29, 44);
        g.fillStyle = edge; g.fillRect(x + w * 0.23, top - 44, w * 0.29, 3);
      }
      for (let wy = top + 14; wy < GROUND - 24; wy += pane * 2.1) {
        if (rnd() < 0.18) continue;
        for (let wx = x + 9; wx < x + w - side - pane; wx += pane * 1.71) panes.push({ x: Math.round(wx), y: Math.round(wy), w: pane, h: Math.round(pane * 0.74), rank: rnd(), color: tint });
      }
      x += w + (rnd() < 0.25 ? 14 : 3);
    }
  });
  // In rank order and evenly spaced, so the lit share on screen is the share asked for.
  panes.sort((a, b) => a.rank - b.rank).forEach((p, i) => { p.rank = (i + 0.5) / panes.length; });
  return { width, towers, panes, lights: bake(width, GROUND, () => {}) };
}
/** Repaints only the windows between two shares, so a change costs little per frame. */
function lightCity(c: City, share: number, strength: number, from = 0, to = 1): void {
  const g = c.lights.getContext("2d")!;
  const first = Math.max(0, Math.floor(Math.min(from, to) * c.panes.length) - 1), last = Math.ceil(Math.max(from, to) * c.panes.length) + 1;
  for (const p of c.panes.slice(first, last)) {
    const lit = p.rank <= share;
    g.clearRect(p.x, p.y, p.w, p.h);
    g.globalAlpha = lit ? strength * (0.19 + 0.81 * ((p.rank * 97) % 1)) : 0.07;
    g.fillStyle = lit ? p.color : "#8f86c4";
    g.fillRect(p.x, p.y, p.w, p.h);
  }
  g.globalAlpha = 1;
}

/** A soft spot of light, painted once and stretched where needed. */
const glowOf = (color: string) => bake(128, 128, (g) => {
  const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, `${color}88`);
  fill.addColorStop(0.4, `${color}33`);
  fill.addColorStop(1, `${color}00`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
});

type BayLook = "shut" | "lit" | "target";
/** A door number in a frame. It sits left of the spot, so the visitor stands beside it. */
function paintBay(g: CanvasRenderingContext2D, door: string, look: BayLook): void {
  const color = look === "lit" ? C.cyan : look === "target" ? C.amber : C.violet;
  g.translate(20, 20);
  cut(g, 0, 0, 190, 300, 26);
  g.fillStyle = look === "lit" ? "#123f5a" : "#0d1633";
  g.fill();
  if (look === "lit") {
    const inside = g.createLinearGradient(0, 0, 0, 300);
    inside.addColorStop(0, "#35e8d866"); inside.addColorStop(1, "#35e8d808");
    g.fillStyle = inside; g.fill();
  } else {
    g.strokeStyle = "#ffffff12"; g.lineWidth = 2;
    for (let y = 112; y < 174; y += 14) { g.beginPath(); g.moveTo(8, y); g.lineTo(182, y); g.stroke(); }
  }
  g.strokeStyle = color; g.globalAlpha = look === "shut" ? 0.6 : 1; g.lineWidth = look === "shut" ? 2.5 : 4;
  cut(g, 0, 0, 190, 300, 26); g.stroke();
  g.globalAlpha = 1; g.fillStyle = look === "shut" ? "#c9c1f2" : color;
  g.font = `700 88px ${FONT}`; g.textAlign = "center"; g.fillText(door, 95, 88);
  const name = stations[door]?.[2];
  if (name) {
    // Leave the middle of the shutter free for the owl flying at y = 568.
    g.fillStyle = "#07152a"; g.fillRect(4, 202, 182, 75);
    g.fillStyle = C.text; g.font = `600 43px ${FONT}`; g.fillText(name, 95, 253, 169);
  }
}

export interface Scene {
  light(share: number): void;
  show(next: Shown): void;
  spec(use: { start: number; use(id: string): void | Promise<void>; hint(): string; walker(): Readonly<Walker> | null }): SceneSpec;
  destroy(): void;
}

export function createScene(places: readonly Place[], manifest: Manifest): Scene {
  const width = Math.max(2000, (places.at(-1)?.x ?? 0) + 1000);
  let shown: Shown = { lit: new Set(), done: new Set(), target: null, outcome: null };
  let want = 1, share = 1, stride = 0;

  const far = city(7, 1900, C.far, "#335979", 204, 486, 6);
  const mid = city(23, 2300, C.mid, "#305676", 366, 602, 9);
  const relight = (from: number, to: number) => { lightCity(far, share, 0.31, from, to); lightCity(mid, share, 0.56, from, to); };
  relight(0, 1);

  const sky = bake(8, 900, (g) => {
    const fill = g.createLinearGradient(0, 0, 0, 760);
    fill.addColorStop(0, C.night); fill.addColorStop(0.55, "#17365a"); fill.addColorStop(0.85, "#456987"); fill.addColorStop(1, "#ff9966");
    g.fillStyle = fill; g.fillRect(0, 0, 8, 900);
  });
  const haze = bake(8, 260, (g) => {
    const fill = g.createLinearGradient(0, 0, 0, 260);
    fill.addColorStop(0, "#31658500"); fill.addColorStop(1, "#4b8d9abd");
    g.fillStyle = fill; g.fillRect(0, 0, 8, 260);
  });
  const floor = bake(8, 176, (g) => {
    const fill = g.createLinearGradient(0, 0, 0, 176);
    fill.addColorStop(0, "#233954"); fill.addColorStop(0.2, C.deck); fill.addColorStop(1, C.night);
    g.fillStyle = fill; g.fillRect(0, 0, 8, 176);
  });
  const glow = { cyan: glowOf(C.cyan), amber: glowOf(C.amber), rose: glowOf(C.rose), violet: glowOf(C.violet) };
  const bays = new Map<string, HTMLCanvasElement>();
  const bay = (door: string, look: BayLook) => {
    const name = `${door} ${look}`;
    let made = bays.get(name);
    if (!made) bays.set(name, (made = bake(230, 340, (g) => paintBay(g, door, look), 1.4)));
    return made;
  };
  const drops = random(5);
  const rain = Array.from({ length: 110 }, () => ({ x: drops(), y: drops() * 940, length: 16 + drops() * 24, speed: 620 + drops() * 420 }));

  // The chart: every door on the deck as a point above the table, joined where the record joins them.
  const stars = manifest.doors.filter((door) => door.world === "deck").map((door, i, all) => {
    const turn = (i / all.length) * Math.PI * 2, out = i % 2 ? 1 : 0.58;
    return { id: door.id, x: Math.cos(turn) * 150 * out, y: Math.sin(turn) * 84 * out };
  });
  const star = new Map(stars.map((s) => [s.id, s]));
  const lines = manifest.links.filter(([a, b]) => star.has(a) && star.has(b));

  const tile = (g: CanvasRenderingContext2D, view: View, c: City) => {
    for (let x = Math.floor(view.x / c.width) * c.width; x < view.x + view.width; x += c.width) {
      g.drawImage(c.towers, x, 0);
      g.drawImage(c.lights, x, 0);
    }
  };
  const seen = (view: View, x: number, room = 260) => x > view.x - room && x < view.x + view.width + room;
  const lookOf = (door: string): BayLook => (shown.target === door ? "target" : shown.done.has(door) || shown.lit.has(door) ? "lit" : "shut");

  // The board occupies the left side of its anchor. The gaps to its right are
  // wide enough for the machinery even when the owl is beside the walker.
  const plant: NonNullable<LayerSpec["images"]> = [];
  function install(src: string, x: number, width: number, height: number) {
    plant.push({ src, x, width, height, y: GROUND - height + 6 });
  }
  for (const { id, x, door } of places) {
    if (id === "board") {
      install(uplink, x - 608, 327, 412);
      install(relay, x + 46, 249, 494);
    } else if (id === "chart") install(cooler, x + 57, 222, 242);
    else if (door === "18") install(uplink, x + 54, 318, 401);
    else if (door === "12") install(cooler, x + 48, 246, 269);
    else install(relay, x + 70, 200, 397);
  }

  const layers: LayerSpec[] = [
    { id: "sky", depth: 0, draw(g, view) { g.drawImage(sky, view.x, 0, view.width, 900); } },
    { id: "moon", depth: 0.04, draw(g, view) {
      const x = 379 + view.x - (view.x % 1600);
      g.globalAlpha = 0.32; g.drawImage(glow.cyan, x - 190, -37, 380, 380);
      g.globalAlpha = 1; g.fillStyle = "#f3d6ab";
      g.beginPath(); g.arc(x, 153, 72, 0, Math.PI * 2); g.fill();
    } },
    { id: "far", depth: 0.12, draw: (g, view) => tile(g, view, far) },
    { id: "haze", depth: 0, draw(g, view) { g.drawImage(haze, view.x, GROUND - 260, view.width, 260); } },
    { id: "mid", depth: 0.3, draw: (g, view) => tile(g, view, mid) },
    // The city answers the call: searchlights, cyan when the evidence agrees and rose when it does not.
    { id: "beams", depth: 0, draw(g, view) {
      if (!shown.outcome) return;
      g.fillStyle = shown.outcome === "right" ? C.cyan : C.rose;
      for (const [at, lean] of [[0.14, 0.22], [0.36, -0.16]] as const) {
        const x = view.x + view.width * at, sway = lean * 520 + (view.motion === "full" ? Math.sin(view.time * 0.5 + at * 9) * 90 : 0);
        for (const [spread, strength] of [[74, 0.1], [34, 0.16]] as const) {
          g.globalAlpha = strength;
          g.beginPath(); g.moveTo(x - 5, GROUND - 95); g.lineTo(x + 5, GROUND - 95); g.lineTo(x + sway + spread, 0); g.lineTo(x + sway - spread, 0); g.fill();
        }
      }
      g.globalAlpha = 1;
    } },
    { id: "deck", depth: 1, draw(g, view) {
      g.drawImage(floor, view.x, GROUND - 6, view.width, 182);
      // The lamps leave broken reflections on the damp slab.
      for (const unit of plant) {
        if (!seen(view, unit.x, 360)) continue;
        const x = unit.x + unit.width / 2;
        g.fillStyle = "#080b24bf"; g.beginPath(); g.ellipse(x, GROUND + 5, unit.width * .62, 16, 0, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 0.32;
        g.drawImage(glow.cyan, x - 120, GROUND - 54, 240, 185);
        g.globalAlpha = 1;
      }
      // Rail along the edge of the roof.
      g.fillStyle = "#387884"; g.fillRect(view.x, GROUND - 92, view.width, 5);
      g.fillStyle = "#233954";
      for (let x = Math.floor(view.x / 140) * 140; x < view.x + view.width; x += 140) g.fillRect(x, GROUND - 92, 6, 88);
      // Joints in the deck lean away from the middle of the view.
      const centre = view.x + view.width / 2;
      g.strokeStyle = "#31658855"; g.lineWidth = 2; g.beginPath();
      for (let x = Math.floor(view.x / 180) * 180 - 180; x < view.x + view.width + 180; x += 180) { g.moveTo(x, GROUND); g.lineTo(x + (x - centre) * 0.35, 900); }
      for (const y of [748, 788, 844]) { g.moveTo(view.x, y); g.lineTo(view.x + view.width, y); }
      g.stroke();
    } },
    { id: "wet", depth: 1, effect: true, draw(g, view) {
      for (const place of places) {
        if (!seen(view, place.x)) continue;
        const look = place.door ? lookOf(place.door) : "lit";
        g.globalAlpha = look === "shut" ? 0.3 : 0.65;
        g.drawImage(look === "target" ? glow.amber : look === "shut" ? glow.violet : place.id === "board" ? glow.rose : glow.cyan, place.x - 300, GROUND - 40, 330, 190);
      }
      g.globalAlpha = 1;
    } },
    { id: "equipment", depth: 1, images: plant },
    { id: "places", depth: 1, draw(g, view) {
      for (const place of places) {
        if (!seen(view, place.x)) continue;
        if (place.door) {
          const look = lookOf(place.door);
          if (look === "target") {
            g.globalAlpha = 0.28 + (view.motion === "full" ? 0.1 * Math.sin(view.time * 2.2) : 0);
            g.drawImage(glow.amber, place.x - 340, -60, 420, GROUND + 60);
            // Solid downward chevron: visible with motion off and independent of colour.
            g.globalAlpha = 1;
            g.save(); g.translate(place.x - 135, GROUND - 366);
            g.fillStyle = C.amber;
            g.beginPath(); g.moveTo(-45, -27); g.lineTo(0, 0); g.lineTo(45, -27);
            g.lineTo(45, -4); g.lineTo(0, 26); g.lineTo(-45, -4); g.fill();
            g.restore();
          }
          g.drawImage(bay(place.door, look), place.x - 250, GROUND - 318, 230, 340);
        } else if (place.id === "board") drawBoard(g, place.x);
        else drawChart(g, place.x, view);
      }
    } },
    { id: "rain", depth: 1.15, effect: true, draw(g, view) {
      if (view.motion === "reduced") return;
      g.strokeStyle = "#b4c0ff3d"; g.lineWidth = 1.6; g.beginPath();
      for (const drop of rain) {
        const y = (drop.y + view.time * drop.speed) % 940 - 20, x = view.x + ((drop.x * view.width - y * 0.22) % view.width + view.width) % view.width;
        g.moveTo(x, y); g.lineTo(x - drop.length * 0.22, y + drop.length);
      }
      g.stroke();
    } },
  ];

  function drawBoard(g: CanvasRenderingContext2D, x: number): void {
    const color = shown.outcome === "right" ? C.cyan : C.rose;
    g.fillStyle = "#233954"; g.fillRect(x - 232, GROUND - 235, 12, 235); g.fillRect(x - 58, GROUND - 235, 12, 235);
    cut(g, x - 262, GROUND - 376, 244, 172, 22);
    g.fillStyle = "#111731fc"; g.fill();
    g.strokeStyle = color; g.lineWidth = 4; g.stroke();
    g.fillStyle = C.text; g.textAlign = "left"; g.font = `700 40px ${FONT}`; g.fillText("Job board", x - 236, GROUND - 315, 201);
    g.font = `27px ${FONT}`; g.fillStyle = "#c9c1f2";
    g.fillText(shown.outcome === "right" ? "Case closed" : shown.outcome ? "Call disputed" : shown.target ? "Job taken" : "Open question", x - 236, GROUND - 267, 201);
    g.fillStyle = color;
    for (let i = 0; i < 3; i += 1) { g.globalAlpha = i < shown.done.size ? 1 : 0.25; g.fillRect(x - 236 + i * 62, GROUND - 232, 50, 12); }
    g.globalAlpha = 1;
  }
  function drawChart(g: CanvasRenderingContext2D, x: number, view: View): void {
    const cx = x - 150, cy = GROUND - 262 + (view.motion === "full" ? Math.sin(view.time * 0.8) * 4 : 0);
    g.fillStyle = "#233954"; g.beginPath(); g.ellipse(cx, GROUND - 40, 92, 18, 0, 0, 7); g.fill(); g.fillRect(cx - 14, GROUND - 40, 28, 42);
    g.strokeStyle = C.cyan; g.lineWidth = 2.5; g.beginPath(); g.ellipse(cx, GROUND - 44, 84, 14, 0, 0, 7); g.stroke();
    g.fillStyle = "#07152ac2"; g.beginPath(); g.ellipse(cx, cy, 174, 109, 0, 0, 7); g.fill();
    g.strokeStyle = "#39aabb90"; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.text; g.font = `600 34px ${FONT}`; g.textAlign = "center"; g.fillText("Chart", cx, GROUND - 389);
    g.globalAlpha = 0.5; g.drawImage(glow.cyan, cx - 210, cy - 150, 420, 300); g.globalAlpha = 1;
    for (const [a, b] of lines) {
      const from = star.get(a)!, to = star.get(b)!, on = shown.lit.has(a) && shown.lit.has(b);
      g.strokeStyle = on ? "#aef7ef" : "#35e8d859"; g.lineWidth = on ? 2.5 : 1;
      g.beginPath(); g.moveTo(cx + from.x, cy + from.y); g.lineTo(cx + to.x, cy + to.y); g.stroke();
    }
    for (const s of stars) {
      const on = shown.lit.has(s.id);
      g.fillStyle = on ? "#ffffff" : "#77e8d8c0";
      g.beginPath(); g.arc(cx + s.x, cy + s.y, on ? 6.5 : 3, 0, 7); g.fill();
    }
  }

  /** A walker in a long coat, seen from the side. */
  function drawWalker(g: CanvasRenderingContext2D, walker: Walker, view: View): void {
    const swing = walker.moving ? Math.sin(stride) : 0, bob = walker.moving ? Math.abs(Math.cos(stride)) * 3 : 0;
    g.save();
    g.translate(walker.x, walker.y);
    if (view.quality.effects) { g.globalAlpha = 0.5; g.drawImage(glow.rose, -70, -18, 140, 50); g.globalAlpha = 1; }
    g.scale(walker.facing, 1);
    g.strokeStyle = "#0a0720"; g.lineCap = "round"; g.lineWidth = 11;
    for (const side of [1, -1]) { g.beginPath(); g.moveTo(0, -52 - bob); g.lineTo(side * swing * 17, -26); g.lineTo(side * swing * 24 - 2, -3); g.stroke(); }
    g.fillStyle = "#241a5c";
    g.beginPath(); g.moveTo(-13, -116 - bob); g.quadraticCurveTo(-24 - swing * 5, -66, -25 - Math.abs(swing) * 12, -30); g.lineTo(17, -34); g.quadraticCurveTo(18, -80, 13, -116 - bob); g.closePath(); g.fill();
    g.strokeStyle = "#8f86c4"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#0a0720"; g.beginPath(); g.ellipse(2, -133 - bob, 12, 14, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = C.cyan; g.fillRect(5, -137 - bob, 9, 4);
    g.strokeStyle = C.rose; g.lineWidth = 7; g.beginPath(); g.moveTo(-9, -117 - bob); g.lineTo(11, -115 - bob); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.moveTo(-9, -116 - bob); g.quadraticCurveTo(-30, -112 - bob + swing * 5, -44 - Math.abs(swing) * 10, -98 + swing * 7); g.stroke();
    g.restore();
  }

  /** The owl: a small drone with two lit eyes and short rotors for wings. */
  function drawOwl(g: CanvasRenderingContext2D, at: { x: number; y: number; speaking: boolean }, view: View): void {
    const full = view.motion === "full", lift = full ? Math.sin(view.time * 2.1) * 7 : 0, beat = full ? Math.sin(view.time * 17) * 8 : 0;
    g.save();
    g.translate(at.x, at.y + lift);
    if (view.quality.effects) g.drawImage(at.speaking ? glow.amber : glow.cyan, -80, -80, 160, 160);
    g.fillStyle = "#4b3f96";
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(side * 15, -4); g.lineTo(side * 54, -18 - beat); g.lineTo(side * 42, 9); g.closePath(); g.fill(); }
    g.fillStyle = "#2a2156"; g.strokeStyle = "#b9b0ea"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-19, -13); g.lineTo(-14, -31); g.lineTo(-5, -18); g.lineTo(5, -18); g.lineTo(14, -31); g.lineTo(19, -13);
    g.quadraticCurveTo(25, 17, 0, 24); g.quadraticCurveTo(-25, 17, -19, -13); g.fill(); g.stroke();
    for (const side of [-8.5, 8.5]) {
      g.fillStyle = C.night; g.strokeStyle = C.cyan; g.lineWidth = 2.5; g.beginPath(); g.arc(side, -3, 7, 0, 7); g.fill(); g.stroke();
      g.fillStyle = C.amber; g.beginPath(); g.arc(side, -3, at.speaking ? 3.6 : 2.5, 0, 7); g.fill();
    }
    g.restore();
  }

  return {
    light(next) { want = next; },
    show(next) { shown = next; },
    spec: ({ start, use, hint, walker }) => ({
      width, start, speed: 400,
      groundAt: () => GROUND + 34,
      layers,
      spots: places.map((place) => ({ id: place.id, x: place.x, label: place.label, reach: 130, use: () => use(place.id) })),
      drawWalker,
      owl: { name: "Owl", draw: drawOwl, hint },
      update(dt, view) {
        if (walker()?.moving) stride += dt * 11;
        if (share !== want) {
          const before = share, step = view.motion === "reduced" ? 1 : dt * 0.35;
          share = Math.abs(want - share) <= step ? want : share + Math.sign(want - share) * step;
          relight(before, share);
        }
      },
    }),
    destroy() { bays.clear(); for (const c of [far, mid]) c.towers.width = c.lights.width = 0; },
  };
}
