// Painters for the sky and the road. Run by bake.mjs in a browser page; nothing here ships to visitors.
let seed = 41;
export const reseed = (n) => { seed = n >>> 0; };
export const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export function mix(a, b, t, jitter = 0) {
  const p = hex(a), q = hex(b), n = (rnd() - 0.5) * jitter;
  return "#" + p.map((v, i) => Math.round(clamp(lerp(v, q[i], t) + n, 0, 255)).toString(16).padStart(2, "0")).join("");
}
export function ramp(stops, t, jitter = 0) {
  const at = clamp(t, 0, 1);
  for (let i = 1; i < stops.length; i += 1) {
    const [x0, c0] = stops[i - 1], [x1, c1] = stops[i];
    if (at <= x1) return mix(c0, c1, (at - x0) / (x1 - x0), jitter);
  }
  return stops[stops.length - 1][1];
}
/** Short curved brush strokes scattered over a box. */
export function daub(g, count, [x0, y0, x1, y1], colour, length, width, angle, alpha = 0.55) {
  g.lineCap = "round";
  for (let i = 0; i < count; i += 1) {
    const x = lerp(x0, x1, rnd()), y = lerp(y0, y1, rnd());
    const a = (typeof angle === "function" ? angle(x, y) : angle) + (rnd() - 0.5) * 0.4, l = length * (0.5 + rnd());
    g.strokeStyle = colour(x, y);
    g.lineWidth = width * (0.4 + rnd());
    g.globalAlpha = alpha * (0.45 + rnd() * 0.55);
    g.beginPath();
    g.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2);
    g.quadraticCurveTo(x, y - l * 0.1, x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2);
    g.stroke();
  }
  g.globalAlpha = 1;
}

const swirl = (x, y) => Math.sin(x * 0.0042) * 0.7 + Math.cos(y * 0.006 + x * 0.002) * 0.8;

/** The sky you see when you look straight up. Dark enough for white words anywhere. */
export function night(g, w, h) {
  const stops = [[0, "#120c5e"], [0.5, "#24158a"], [0.82, "#3d1f9e"], [1, "#5c2492"]];
  reseed(41);
  for (let y = 0; y < h; y += 5) { g.fillStyle = ramp(stops, y / h); g.fillRect(0, y, w, 5); }
  daub(g, 4200, [0, 0, w, h], (_x, y) => ramp(stops, y / h + (rnd() - 0.5) * 0.2, 26), 92, 12, swirl, 0.5);
  daub(g, 260, [0, 0, w, h], () => mix("#3b62d8", "#a03fc0", rnd(), 30), 74, 5, swirl, 0.24);
}
