// SPDX-License-Identifier: MIT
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

/** The sky above the road: night at the top, where the stars are, and a warm edge behind the hills. */
export function dusk(g, w, h) {
  const stops = [[0, "#150e66"], [0.34, "#2c1a9a"], [0.48, "#6a2cc8"], [0.58, "#d83f9f"], [0.66, "#ff8160"], [0.74, "#ffc65a"], [1, "#ffc65a"]];
  reseed(7);
  for (let y = 0; y < h; y += 4) { g.fillStyle = ramp(stops, y / h); g.fillRect(0, y, w, 4); }
  daub(g, 4600, [0, 0, w, h * 0.85], (_x, y) => ramp(stops, y / h + (rnd() - 0.5) * 0.1, 30), 96, 12, swirl, 0.5);
  daub(g, 220, [0, h * 0.25, w, h * 0.55], () => mix("#4fd0ff", "#ff6ad0", rnd(), 30), 80, 5, swirl, 0.3);
}

// far hills, near hills, grass light, grass dark, path, two flower colours
const LANDS = {
  garden: ["#5a3fd0", "#1c8f9c", "#3fcf8e", "#0b6b60", "#ffe6c8", "#ff5fa8", "#ffd84f"],
  ember: ["#a03fc0", "#d8502f", "#ffb030", "#a8401c", "#fff0d0", "#3a43ff", "#ff3f6a"],
  orchard: ["#7a3fe0", "#c02f8a", "#ff7ab0", "#8a1f6b", "#ffe9d6", "#ffd257", "#29c5ff"],
  violet: ["#4f3fd8", "#7a2fd0", "#a86af0", "#3a1a8c", "#ffe6c8", "#ffc02e", "#3fe0c8"],
  river: ["#5a3fe0", "#2f6fe0", "#3fb8e8", "#1a3f9c", "#fff0dc", "#ff8a1c", "#ff77c8"],
};
const numberOf = (name) => Object.keys(LANDS).indexOf(name);

function band(g, w, h, top, paint) {
  g.save();
  g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) g.lineTo(x, top(x));
  g.lineTo(w, h); g.closePath(); g.clip();
  paint();
  g.restore();
}

/** Two ridges. World y 400 is the top of this strip. */
export function hills(g, w, h, name) {
  const [far, near] = LANDS[name], k = numberOf(name);
  reseed(100 + k);
  for (const [i, colour] of [far, near].entries()) {
    const top = (x) => 110 + i * 70 - 80 * Math.pow(Math.abs(Math.sin(x * 0.0023 + k * 1.7 + i * 2) + 0.5 * Math.sin(x * 0.0061 + k + i)), 1.4) * (i ? 0.5 : 0.75);
    band(g, w, h, top, () => {
      g.fillStyle = colour; g.fillRect(0, 0, w, h);
      daub(g, 1500, [0, 0, w, h], (_x, y) => mix(colour, i ? "#ffb070" : "#ff8fc0", clamp((y - 60) / h, 0, 1) * 0.55, 34), 70, 11, (x) => 0.7 * Math.cos(x * 0.0023 + k * 1.7 + i * 2), 0.6);
    });
  }
}

function plant(g, x, y, s, kind, [, , light, dark, , one, two]) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = "round";
  g.fillStyle = "rgba(42,17,96,.3)"; g.beginPath(); g.ellipse(0, 2, 26, 7, 0, 0, 7); g.fill();
  const bloom = rnd() < 0.5 ? one : two;
  if (kind === 0) {
    const tall = 56 + rnd() * 40;
    g.strokeStyle = dark; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(12, -tall / 2, 0, -tall); g.stroke();
    for (let i = 0; i < 9; i += 1) { const a = i / 9 * 6.283; g.fillStyle = i % 2 ? bloom : mix(bloom, "#ffffff", 0.3); g.beginPath(); g.ellipse(Math.cos(a) * 18, -tall + Math.sin(a) * 15, 15, 9, a, 0, 7); g.fill(); }
    g.fillStyle = "#fff2c0"; g.beginPath(); g.arc(0, -tall, 9, 0, 7); g.fill();
  } else if (kind === 1) {
    g.strokeStyle = mix(dark, "#2a1160", 0.5); g.lineWidth = 11; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-8, -40, 4, -78); g.stroke();
    for (let i = 0; i < 40; i += 1) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 44; g.fillStyle = mix(light, i % 3 ? dark : bloom, rnd() * 0.7, 20); g.beginPath(); g.ellipse(4 + Math.cos(a) * r, -104 + Math.sin(a) * r * 0.8, 13, 8, a, 0, 7); g.fill(); }
  } else {
    for (let i = 0; i < 9; i += 1) { const a = -1.57 + (i - 4) * 0.24; g.strokeStyle = mix(light, dark, rnd(), 24); g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.cos(a) * 18, Math.sin(a) * 30, Math.cos(a) * 42, Math.sin(a) * (44 + rnd() * 20)); g.stroke(); }
  }
  g.restore();
}

/** Ground, road and plants. World y 460 is the top of this strip. Keep the curve equal to groundAt in regions.ts. */
export function land(g, w, h, name) {
  const colours = LANDS[name], [, , light, dark, path, one, two] = colours, k = numberOf(name);
  const road = (x) => 716 - 460 + 14 * Math.sin(x * 0.004);
  reseed(200 + k);
  const back = [];
  for (let x = 20; x < w; x += 46 + rnd() * 90) back.push([x, road(x) - 46 - rnd() * 26, 0.55 + rnd() * 0.5, Math.floor(rnd() * 3)]);
  const top = (x) => road(x) - 74 + 12 * Math.sin(x * 0.007 + k);
  band(g, w, h, top, () => {
    g.fillStyle = mix(light, dark, 0.4); g.fillRect(0, 0, w, h);
    daub(g, 5200, [0, 140, w, h], (x, y) => mix(light, dark, clamp((y - road(x) + 60) / 230, 0, 1) * 0.9 + (rnd() - 0.5) * 0.3, 34), 66, 12, (x) => 0.3 * Math.sin(x * 0.006), 0.6);
    daub(g, 420, [0, 170, w, h], () => (rnd() < 0.5 ? one : two), 26, 5, 0.1, 0.5);
  });
  for (const [x, y, s, kind] of back) plant(g, x, y, s, kind, colours);
  const trail = (colour, width, shift) => {
    g.strokeStyle = colour; g.lineWidth = width; g.lineCap = "butt"; g.beginPath();
    for (let x = -20; x <= w + 20; x += 20) g.lineTo(x, road(x) + shift);
    g.stroke();
  };
  trail("rgba(42,17,96,.45)", 62, 12); trail(path, 50, 8);
  for (let i = 0; i < 1100; i += 1) { const x = rnd() * w; g.globalAlpha = 0.5; g.fillStyle = mix("#e0a982", "#ffffff", rnd()); g.beginPath(); g.ellipse(x, road(x) + 8 + (rnd() - 0.5) * 42, 6 + rnd() * 12, 2 + rnd() * 2, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  for (let x = 30; x < w; x += 90 + rnd() * 150) plant(g, x, road(x) + 96 + rnd() * 66, 0.9 + rnd() * 0.5, rnd() < 0.55 ? 2 : 0, colours);
}
