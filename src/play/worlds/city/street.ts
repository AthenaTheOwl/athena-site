// The street: still layers, the clock, the working parts on each building, the keeper and the owl.
import type { LayerSpec, View, Walker } from "../../contracts";
import type { Outcome } from "./model";
import { box, dot, gear as cutGear, glow as castGlow, INK, line, plate, POSTER, stamp, turning, words, type G } from "./brass";
import { GROUND, LAMPS, QUAY, STREET, type Building, type District } from "./plan";
import sheet from "./art/layers.json";

const urls = import.meta.glob<string>("./art/*.webp", { eager: true, query: "?url", import: "default" });
const strips = (id: string) => sheet.filter((s) => s.layer === id).map((s) => ({ src: urls[`./art/${s.file}`], x: s.x, y: s.y, width: s.width + 1, height: s.height }));
const depth = (id: string) => sheet.find((s) => s.layer === id)!.depth;

const gear = (g: G, x: number, y: number, r: number, teeth: number, angle: number, colour: string, dark: string, spokes = 5) =>
  stamp(g, `gear ${r} ${teeth} ${colour} ${dark} ${spokes}`, r * 2.32, x, y, angle, (c) => cutGear(c, 0, 0, r, teeth, 0, colour, dark, spokes));
const glow = (g: G, x: number, y: number, r: number, colour: string, alpha = 1) => stamp(g, `glow ${r} ${colour} ${alpha}`, r * 2, x, y, 0, (c) => castGlow(c, 0, 0, r, colour, alpha));

/** What the street needs to know: how each district's machine was last judged, and who is near. */
export interface StreetState { judged(d: District): Outcome | null; lamps(): number; near(): string | null }

const seen = (x: number, half: number, v: View) => x + half > v.x && x - half < v.x + v.width;

export function streetLayers(state: StreetState): LayerSpec[] {
  const gait = (d: District) => { const o = state.judged(d); return o === null ? "stopped" : o === "wrong" ? "slips" : "smooth"; };
  const count = () => ([0, 1, 2, 3] as District[]).filter((d) => gait(d) === "smooth").length;
  const row = (g: G, v: View, list: number[][], colour: string, dark: string, speed: number) => {
    for (const [i, [x, y, r, d]] of list.entries()) if (seen(x, r * 1.2, v)) gear(g, x, y, r, 20, (i % 2 ? -1 : 1) * turning(v.time, gait(d as District), speed), colour, dark);
  };
  return [
    { id: "sky", depth: depth("sky"), images: strips("sky") },
    { id: "clock", depth: 0.06, draw: (g, v) => clock(g, v, count()) },
    { id: "far", depth: depth("far"), images: strips("far"), draw: (g, v) => row(g, v, [[520, 430, 74, 0], [1180, 410, 92, 1], [1700, 440, 80, 2], [2250, 420, 86, 3]], "#c47c72", "#6a3a63", 0.4) },
    { id: "near", depth: depth("near"), images: strips("near"), draw: (g, v) => row(g, v, [[250, 520, 60, 0], [700, 500, 84, 0], [1120, 540, 66, 1], [1560, 505, 90, 1], [2020, 520, 74, 2], [2500, 505, 82, 3]], "#b8782f", "#3a2140", 0.7) },
    { id: "street", depth: depth("street"), images: strips("street"), draw: (g, v) => {
      for (const b of STREET) if (seen(b.x, b.w / 2 + 160, v)) { feature(g, b, v, gait(b.district)); doorway(g, b, v, state.near() === b.door, b.machine ? state.judged(b.district) : undefined); }
      LAMPS.forEach((x, i) => { if (seen(x, 100, v)) lamp(g, x, i < state.lamps(), v); });
    } },
    { id: "glints", depth: 1, effect: true, draw: (g, v) => {
      g.strokeStyle = "rgba(255,226,170,.45)"; g.lineWidth = 2.5; g.beginPath();
      for (let i = 0; i < 26; i++) { const x = v.x + ((((i * 173 + v.time * 14 - v.x) % (v.width + 100)) + v.width + 100) % (v.width + 100)) - 50, y = QUAY + 14 + ((i * 47) % 160); g.moveTo(x, y); g.lineTo(x + 34 + (i % 4) * 14, y); }
      g.stroke();
    } },
  ];
}

function clock(g: G, v: View, n: number) {
  const x = v.width * 0.5, y = 205, R = 165, hour = -Math.PI / 2 + (n * Math.PI) / 6, minute = n ? v.time * 0.1 * n : 0;
  glow(g, x, y, 380, "#fff0b8", 0.7); gear(g, x, y, R + 13, 44, minute * 0.3, "#d99a3a", "#6b4614", 0);
  stamp(g, "clock face", R * 2 + 4, x, y, 0, (c) => {
    dot(c, 0, 0, R, "#fff1cc"); c.strokeStyle = "#c9802f"; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, R - 13, 0, 7); c.stroke();
    ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((s, i) => words(c, s, Math.sin((i * Math.PI) / 6) * (R - 42), -Math.cos((i * Math.PI) / 6) * (R - 42) + 13, 38, "#7a2f3b", "center", POSTER));
  });
  for (const [a, l, w] of [[hour, 78, 12], [minute, 116, 7]]) line(g, [[x, y], [x + Math.sin(a) * l, y - Math.cos(a) * l]], "#4a1a28", w);
  dot(g, x, y, 12, INK.brass);
}

function lamp(g: G, x: number, on: boolean, v: View) {
  line(g, [[x, QUAY - 28], [x, QUAY - 190]], "#1f3d3f", 6);
  box(g, x - 9, QUAY - 44, 18, 18, 2, "#1f3d3f");
  if (on) glow(g, x, QUAY - 206, 95, "#ffd873", 0.8);
  g.fillStyle = on ? "#fff3c4" : "#7b8f8a"; g.beginPath(); g.moveTo(x - 9, QUAY - 190); g.lineTo(x - 13, QUAY - 218); g.lineTo(x + 13, QUAY - 218); g.lineTo(x + 9, QUAY - 190); g.fill();
  g.fillStyle = "#1f3d3f"; g.beginPath(); g.moveTo(x - 16, QUAY - 218); g.lineTo(x, QUAY - 234); g.lineTo(x + 16, QUAY - 218); g.fill();
}

function doorway(g: G, b: Building, v: View, hot: boolean, judged?: Outcome | null) {
  box(g, b.x - 44, GROUND - 124, 88, 124, [44, 44, 0, 0], "#fff0cd");
  box(g, b.x - 36, GROUND - 116, 72, 116, [36, 36, 0, 0], judged ? "#ffd36b" : "#42203a");
  if (!judged) { line(g, [[b.x, GROUND - 114], [b.x, GROUND]], "#8a4a52", 3); dot(g, b.x + 9, GROUND - 50, 5, INK.brass); dot(g, b.x - 9, GROUND - 50, 5, INK.brass); }
  if (hot) { box(g, b.x - 48, GROUND - 128, 96, 130, [48, 48, 0, 0]); g.strokeStyle = "#fff"; g.lineWidth = 5; g.stroke(); }
  plate(g, b.x, GROUND - 146, b.door, 34, INK.milk, "#7a1f2b"); plate(g, b.x, GROUND - 194, b.sign, 30);
  if (judged === undefined) return;
  // The lever stands up until the machine has been judged.
  const x = b.x + 104, y = QUAY - 102, a = judged ? 0.6 : -0.6;
  if (!judged) glow(g, x, y - 20, 64, "#ffe08a", 0.7);
  box(g, x - 24, y, 48, 48, 6, "#7a2f3b"); g.strokeStyle = INK.brass; g.lineWidth = 4; g.stroke();
  line(g, [[x, y + 2], [x + Math.sin(a) * 44, y + 2 - Math.cos(a) * 44]], INK.brass, 7); dot(g, x + Math.sin(a) * 48, y + 2 - Math.cos(a) * 48, 10, judged === "wrong" ? "#e2505f" : judged ? "#3fb89a" : "#c9484f");
}

/** The working part on each roof. */
function feature(g: G, b: Building, v: View, gait: "smooth" | "slips" | "stopped") {
  const top = GROUND - b.h, a = turning(v.time, gait, 1), on = gait === "stopped" ? 0 : 1, t = v.time;
  const window = (x: number, y: number, w: number, h: number, draw: () => void) => { g.save(); box(g, x, y, w, h, 30, INK.dark); g.clip(); draw(); g.restore(); };
  if (b.door === "17") {
    const tilt = gait === "slips" ? 0.2 : Math.sin(a * 0.6) * 0.14, y = top - 176;
    line(g, [[b.x, top - 74], [b.x, y]], INK.brass, 10); line(g, [[b.x - 150 * Math.cos(tilt), y - 150 * Math.sin(tilt)], [b.x + 150 * Math.cos(tilt), y + 150 * Math.sin(tilt)]], INK.brass, 9); dot(g, b.x, y, 15, INK.brass);
    for (const s of [-1, 1]) { const X = b.x + s * 150 * Math.cos(tilt), Y = y + s * 150 * Math.sin(tilt); line(g, [[X - 34, Y + 56], [X, Y], [X + 34, Y + 56]], INK.brass, 2.5); g.fillStyle = INK.brass; g.beginPath(); g.arc(X, Y + 56, 36, 0, Math.PI); g.fill(); }
    window(b.x - 118, top + 24, 236, 82, () => { gear(g, b.x - 54, top + 64, 46, 16, a, INK.brass, INK.shade); gear(g, b.x + 46, top + 66, 44, 15, -a * 1.06 + 0.2, INK.copper, "#4a1f18"); });
  } else if (b.door === "10") {
    line(g, [[b.x - 122, top - 74], [b.x - 122, top - 114], [b.x + 122, top - 114], [b.x + 122, top - 74]], "#2d2036", 6);
    for (let i = 0; i < 5; i++) { g.save(); g.translate(b.x - 96 + i * 48, top - 112); g.rotate(Math.sin(t * 5 + i) * 0.25 * on); g.fillStyle = INK.brass; g.beginPath(); g.moveTo(-15, 32); g.quadraticCurveTo(-13, 2, 0, 0); g.quadraticCurveTo(13, 2, 15, 32); g.fill(); dot(g, 0, 35, 5, INK.brass); g.restore(); }
  } else if (b.door === "04") {
    const y = top - 195 + Math.sin(t * 0.8) * 7, x = b.x + 110 + Math.sin(a * 0.25) * 40 * on;
    line(g, [[x - 30, y + 40], [b.x + 10, top - 130]], "#4a2a3a", 2); g.fillStyle = "#f6dfae"; g.beginPath(); g.ellipse(x, y, 130, 42, 0, 0, 7); g.fill();
    g.fillStyle = "#c9484f"; for (const q of [-70, 0, 70]) { g.beginPath(); g.ellipse(x + q, y, 15, 42 * Math.sqrt(1 - (q / 130) ** 2), 0, 0, 7); g.fill(); }
    box(g, x - 38, y + 42, 76, 18, 7, "#4a2a3a"); g.save(); g.translate(x - 134, y); g.rotate(a * 3); g.fillStyle = INK.brass; g.fillRect(-4, -30, 8, 60); g.restore();
  } else if (b.door === "06") {
    for (let i = 0; i < 5; i++) { const X = b.x - 108 + i * 54, Y = top - 122 - (i % 2) * 24, lit = on > 0 && (gait === "smooth" ? Math.floor(t * 0.8) % 5 !== i : i % 2 === 0); line(g, [[X, top - 74], [X, Y + 10]], "#2d2036", 5); if (lit) glow(g, X, Y, 52, INK.mint, 0.9); dot(g, X, Y, 14, lit ? "#e4fff4" : "#57807f"); }
  } else if (b.door === "05") {
    dot(g, b.x, top + 70, 64, "#fff0cd"); g.save(); g.beginPath(); g.arc(b.x, top + 70, 57, 0, 7); g.fillStyle = "#26324f"; g.fill(); g.clip(); g.translate(b.x, top + 70); g.rotate(a * 0.4);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { g.fillStyle = ["#7fd4c8", "#e0a93f", "#ec8f7f", "#9b86d8"][(i * 3 + j * 5 + 40) % 4]; g.fillRect(i * 17 - 7, j * 17 - 7, 14, 14); } g.restore();
    if (on && v.quality.effects) for (let i = 0; i < 4; i++) { const q = (t * 0.25 + i / 4) % 1; g.fillStyle = `rgba(255,236,214,${0.5 * (1 - q)})`; g.beginPath(); g.arc(b.x + b.w / 2 - 43 + q * 70, top - 160 - q * 110, 12 + q * 30, 0, 7); g.fill(); }
  } else if (b.door === "03") {
    box(g, b.x - 124, top + 14, 248, 122, 30, "#fff0cd"); window(b.x - 116, top + 22, 232, 106, () => gear(g, b.x, top + 96, 92, 28, a * 0.6, INK.brass, INK.shade, 8));
  } else {
    const q = (((a * 0.2) % 1) + 1) % 1, arc = (k: number) => [b.x - 120 + 240 * k, top - 74 - Math.sin(k * Math.PI) * 110];
    g.save(); g.setLineDash([4, 12]); line(g, Array.from({ length: 21 }, (_, i) => arc(i / 20)), "rgba(255,244,214,.8)", 4); g.restore(); const [X, Y] = arc(q); dot(g, X, Y, 17, "#fff7e2"); dot(g, X, Y, 6, "#3b2340");
  }
}

export function keeper(g: G, w: Walker, v: View) {
  const s = w.moving && v.motion === "full" ? v.time * 11 : 0, b = Math.abs(Math.sin(s)) * 2.5, coat = "#1d4f55";
  g.save(); g.translate(w.x, w.y); g.scale(1.25 * w.facing, 1.25);
  g.fillStyle = "rgba(50,16,40,.35)"; g.beginPath(); g.ellipse(0, 2, 26, 6, 0, 0, 7); g.fill();
  line(g, [[-5, -28], [-5 + Math.sin(s) * 12, -3]], "#33203f", 8); line(g, [[5, -28], [5 - Math.sin(s) * 12, -3]], "#33203f", 8);
  g.fillStyle = coat; g.beginPath(); g.moveTo(-13, -82 - b); g.quadraticCurveTo(-24, -46, -27, -16); g.lineTo(20, -18); g.quadraticCurveTo(18, -50, 13, -82 - b); g.fill();
  for (const q of [-66, -54, -42]) dot(g, 5, q - b, 2.2, INK.brass);
  line(g, [[-4, -74 - b], [-8 - Math.sin(s) * 9, -46 - b]], "#2b6e70", 8); box(g, -13, -88 - b, 27, 10, 5, "#c9404c");
  g.beginPath(); g.moveTo(-10, -84 - b); g.quadraticCurveTo(-34, -80, -44, -68 + Math.sin(s * 0.7) * 7); g.lineTo(-38, -62); g.quadraticCurveTo(-26, -72, -6, -76 - b); g.fill();
  dot(g, 1, -98 - b, 11.5, "#e8b48f"); g.fillStyle = "#3a2140"; g.beginPath(); g.arc(-1, -101 - b, 12.5, Math.PI * 0.85, Math.PI * 1.95); g.fill();
  box(g, -17, -110 - b, 35, 5, 2, "#3a2140"); box(g, -11, -130 - b, 23, 22, 3, "#3a2140"); box(g, -11, -114 - b, 23, 4, 0, INK.brass); g.restore();
}

/** The engine keeps the owl beside the visitor at shoulder height, so this one hovers on beating wings. */
export function brassOwl(g: G, at: { x: number; y: number; speaking: boolean }, v: View, wound: number) {
  const key = v.time * (at.speaking ? 9 : 1.5) * Math.max(wound, 0.1), sag = wound < 0.15 ? 0.25 : 0, beat = Math.sin(v.time * (4 + wound * 8)) * (v.motion === "full" ? 1 : 0);
  g.save(); g.translate(at.x, at.y + 40 + beat * 3 + sag * 60); g.scale(1.25, 1.25); g.rotate(sag);
  for (const s of [-1, 1]) { g.save(); g.translate(s * 20, -36); g.rotate(s * (0.5 + beat * 0.4)); g.fillStyle = "#b9802c"; g.beginPath(); g.ellipse(s * 15, 0, 20, 7, 0, 0, 7); g.fill(); g.restore(); }
  g.save(); g.translate(-22, -24); g.scale(Math.cos(key), 1); g.fillStyle = "#c9484f"; g.beginPath(); g.ellipse(-4, -9, 6, 8, 0, 0, 7); g.ellipse(-4, 9, 6, 8, 0, 0, 7); g.fill(); g.restore();
  const metal = g.createLinearGradient(-22, -50, 24, 0); metal.addColorStop(0, "#ffe29a"); metal.addColorStop(0.45, INK.brass); metal.addColorStop(1, "#8f5a1b"); g.fillStyle = metal;
  g.beginPath(); g.moveTo(-21, -50); g.lineTo(-19, -64); g.lineTo(-9, -55); g.quadraticCurveTo(0, -58, 9, -55); g.lineTo(19, -64); g.lineTo(21, -50); g.quadraticCurveTo(27, -22, 14, -7); g.quadraticCurveTo(0, -1, -14, -7); g.quadraticCurveTo(-27, -22, -21, -50); g.fill();
  g.strokeStyle = "#7a4d14"; g.lineWidth = 1.6; for (let r = 0; r < 3; r++) for (let q = -1 - (r % 2) * 0.5; q <= 1.5; q++) { g.beginPath(); g.arc(q * 9, -25 + r * 7, 4.6, 0, Math.PI); g.stroke(); }
  for (const [i, q] of [-9, 9].entries()) { gear(g, q, -42, 9.5, 10, (i ? -1 : 1) * key * 0.3, "#7a4d14", "#7a4d14", 0); dot(g, q, -42, 8, "#fff4d2"); if (sag) box(g, q - 6, -43, 12, 3, 1, INK.dark); else { dot(g, q + 1.6, -42, 4, INK.dark); dot(g, q + 2.9, -43.6, 1.4, "#fff"); } }
  g.fillStyle = "#c9484f"; g.beginPath(); g.moveTo(-4, -36); g.lineTo(4, -36); g.lineTo(0, -28); g.fill(); g.restore();
}
