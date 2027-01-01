// SPDX-License-Identifier: MIT
// Paints the street's still layers. Runs only in bake.mjs, never on the site.
import { GROUND, QUAY, STREET, WIDTH } from "../plan";

type C = CanvasRenderingContext2D;
let seed = 23;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function mix(a: string, b: string, t: number, jitter = 0) {
  const p = rgb(a), q = rgb(b), n = (rnd() - 0.5) * jitter;
  return `rgb(${p.map((v, i) => Math.round(clamp(lerp(v, q[i], t) + n, 0, 255))).join(",")})`;
}
const SKY: [number, string][] = [[0, "#155a6b"], [0.28, "#3f9a94"], [0.5, "#f2c98c"], [0.72, "#ef8f78"], [1, "#b7506f"]];
function sky(t: number, jitter = 0) {
  const i = Math.max(1, SKY.findIndex(([at]) => t <= at));
  return mix(SKY[i - 1][1], SKY[i][1], (t - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]), jitter);
}
function canvas(w: number, h: number, paint: (c: C) => void) {
  const el = document.createElement("canvas"); el.width = w; el.height = h;
  paint(el.getContext("2d")!); return el;
}
function daub(c: C, n: number, [x0, y0, x1, y1]: number[], col: (x: number, y: number) => string, len: number, wid: number, angle: number, alpha = 0.5) {
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, rnd()), y = lerp(y0, y1, rnd()), a = angle + (rnd() - 0.5) * 0.5, l = (len * (0.5 + rnd())) / 2;
    c.strokeStyle = col(x, y); c.lineWidth = wid * (0.4 + rnd()); c.globalAlpha = alpha * (0.4 + rnd() * 0.6);
    c.beginPath(); c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l);
    c.quadraticCurveTo(x, y - l * 0.16, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  c.globalAlpha = 1;
}
function roofline(c: C, w: number, base: number, lo: number, hi: number, col: string, win: string) {
  for (let x = -30; x < w;) {
    const bw = 70 + rnd() * 110, h = lo + rnd() * (hi - lo), y = base - h, s = rnd();
    c.fillStyle = col; c.fillRect(x, y, bw, h + 130); c.beginPath();
    if (s < 0.55) { c.moveTo(x - 6, y); c.lineTo(x + 12, y - 42); c.lineTo(x + bw - 12, y - 42); c.lineTo(x + bw + 6, y); }
    else if (s < 0.8) { c.moveTo(x, y); c.quadraticCurveTo(x + bw / 2, y - 95, x + bw, y); }
    else { c.moveTo(x, y); c.lineTo(x + bw / 2, y - 120); c.lineTo(x + bw, y); }
    c.fill();
    for (let k = 0; k < 2; k++) c.fillRect(x + 15 + k * bw * 0.45, y - 62, 9, 26);
    c.fillStyle = win;
    for (let r = 0; r < h / 34; r++) for (let q = 0; q < bw / 26 - 1; q++) if (rnd() < 0.34) {
      c.globalAlpha = 0.35 + rnd() * 0.5; c.beginPath(); c.roundRect(x + 10 + q * 26, y + 12 + r * 34, 10, 17, [5, 5, 0, 0]); c.fill();
    }
    c.globalAlpha = 1; x += bw - 4;
  }
}

const layers: Record<string, () => HTMLCanvasElement> = {
  sky: () => canvas(2240, 740, (c) => {
    for (let y = 0; y < 740; y += 4) { c.fillStyle = sky(clamp(y / 640)); c.fillRect(0, y, 2240, 4); }
    daub(c, 5200, [0, 0, 2240, 740], (_, y) => sky(clamp(y / 640 + (rnd() - 0.5) * 0.1), 26), 90, 13, -0.08, 0.6);
    for (let k = 0; k < 15; k++) {
      const x = rnd() * 2240, y = 60 + rnd() * 400, w = 130 + rnd() * 250;
      daub(c, 70, [x - w, y - 18, x + w, y + 12], () => (rnd() < 0.6 ? mix("#ffe9c4", "#ffd0ad", rnd(), 20) : mix("#f7a78f", "#d9708a", rnd(), 20)), 110, 12, -0.05, 0.55);
      daub(c, 30, [x - w * 0.8, y + 10, x + w * 0.7, y + 26], () => mix("#8f4f7d", "#c06a86", rnd(), 18), 90, 8, -0.03, 0.45);
    }
  }),
  far: () => canvas(2700, 740, (c) => roofline(c, 2700, 620, 90, 250, "#a75f7e", "#ffd99a")),
  near: () => canvas(3440, 740, (c) => {
    roofline(c, 3440, 620, 50, 170, "#6a3a63", "#ffcf7d");
    c.globalCompositeOperation = "source-atop";
    daub(c, 900, [0, 380, 3440, 740], () => mix("#6a3a63", "#8c4a6c", rnd(), 14), 60, 8, 1.5, 0.18);
  }),
  street: () => canvas(WIDTH, 900, (c) => {
    for (const b of STREET) {
      const left = b.x - b.w / 2, top = GROUND - b.h, right = left + b.w;
      c.save(); c.beginPath(); c.rect(left, top, b.w, b.h); c.clip(); c.fillStyle = b.wall[0]; c.fillRect(left, top, b.w, b.h);
      daub(c, b.w * 2.2, [left, top, right, GROUND], (_, y) => mix(b.wall[0], b.wall[1], clamp((GROUND - y) / b.h + (rnd() - 0.5) * 0.5), 26), 46, 12, 1.45, 0.6); c.restore();
      c.fillStyle = b.roof; c.beginPath();
      if (b.door === "05") { const s = b.w / 4; for (let i = 0; i < 4; i++) { c.moveTo(left + i * s, top); c.lineTo(left + i * s, top - 62); c.lineTo(left + (i + 1) * s, top); } c.rect(right - 60, top - 150, 34, 150); }
      else if (b.door === "04") { c.moveTo(left - 8, top); c.lineTo(left + 14, top - 34); c.lineTo(right - 14, top - 34); c.lineTo(right + 8, top); c.closePath(); c.moveTo(b.x - 96, top - 30); c.quadraticCurveTo(b.x - 96, top - 122, b.x, top - 136); c.quadraticCurveTo(b.x + 96, top - 122, b.x + 96, top - 30); }
      else if (b.door === "21") c.ellipse(b.x, top, b.w / 2 + 8, 74, 0, Math.PI, 0);
      else { c.moveTo(left - 12, top); c.quadraticCurveTo(left + 14, top - 34, left + 24, top - 74); c.lineTo(right - 24, top - 74); c.quadraticCurveTo(right - 14, top - 34, right + 12, top); }
      c.closePath(); c.fill(); c.save(); c.clip(); daub(c, 240, [left - 12, top - 140, right + 12, top], () => mix(b.roof, "#ffffff", rnd() * 0.22, 20), 40, 7, 1.4, 0.45); c.restore();
      c.strokeStyle = "rgba(255,240,205,.85)"; c.lineWidth = 6; c.beginPath(); c.moveTo(left - 14, top + 2); c.lineTo(right + 14, top + 2); c.stroke();
      c.strokeStyle = "rgba(60,20,40,.35)"; c.lineWidth = 5; c.beginPath(); c.moveTo(left - 10, top + 9); c.lineTo(right + 10, top + 9); c.stroke();
      const cols = Math.floor((b.w - 40) / 62), gap = (b.w - 40) / cols;
      for (let r = 0; r < Math.floor((b.h - 150) / 78); r++) for (let q = 0; q < cols; q++) {
        const x = left + 20 + gap * (q + 0.5), y = top + 28 + r * 78, off = Math.abs(x - b.x);
        if ((["17", "03"].includes(b.door) && off < 130) || (b.door === "05" && off < 95) || (off < 130 && y + 54 > GROUND - 216)) continue;
        c.fillStyle = "#fff0cd"; c.beginPath(); c.roundRect(x - 17, y - 4, 34, 56, [17, 17, 0, 0]); c.fill();
        c.fillStyle = rnd() < 0.6 ? "#ffc65c" : "#3b4a63"; c.beginPath(); c.roundRect(x - 13, y, 26, 48, [13, 13, 0, 0]); c.fill();
        c.strokeStyle = "#6b3a35"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 48); c.moveTo(x - 13, y + 24); c.lineTo(x + 13, y + 24); c.stroke();
        c.strokeStyle = "#2d2036"; c.lineWidth = 2.5; c.beginPath(); for (let k = -18; k <= 18; k += 6) { c.moveTo(x + k, y + 40); c.lineTo(x + k, y + 54); } c.moveTo(x - 20, y + 40); c.lineTo(x + 20, y + 40); c.stroke();
      }
      c.fillStyle = "rgba(60,20,40,.28)"; c.fillRect(left, GROUND - 16, b.w, 16);
    }
    c.fillStyle = "#d8a184"; c.fillRect(0, GROUND, WIDTH, QUAY - GROUND);
    daub(c, 4200, [0, GROUND + 2, WIDTH, QUAY - 30], (_, y) => mix("#efc29c", "#b9788a", clamp((y - GROUND) / 90 + (rnd() - 0.5) * 0.4), 22), 44, 8, 0, 0.55);
    // The canal holds the street upside down, darker and broken into ripples.
    const H = 900 - QUAY, N = 60, copy = canvas(WIDTH, QUAY, (k) => { k.fillStyle = "#c46a72"; k.fillRect(0, 0, WIDTH, QUAY); k.drawImage(c.canvas, 0, 0, WIDTH, QUAY, 0, 0, WIDTH, QUAY); });
    for (let i = 0; i < N; i++) { const h = H / N, from = QUAY - 30 - ((i + 1) / N) * H * 2.6; c.save(); c.translate(Math.sin(i * 1.3) * (2 + i * 0.16), QUAY + (i + 1) * h); c.scale(1, -1); c.drawImage(copy, 0, from, WIDTH, (H * 2.6) / N, 0, 0, WIDTH, h + 1); c.restore(); }
    const w = c.createLinearGradient(0, QUAY, 0, 900); w.addColorStop(0, "rgba(24,72,88,.45)"); w.addColorStop(1, "rgba(26,24,62,.9)"); c.fillStyle = w; c.fillRect(0, QUAY, WIDTH, H);
    daub(c, 420, [0, QUAY + 10, WIDTH, 895], () => "#ffe2aa", 60, 2.5, 0, 0.3);
    c.fillStyle = "#5e3450"; c.fillRect(0, QUAY - 24, WIDTH, 28);
    daub(c, 1500, [0, QUAY - 22, WIDTH, QUAY + 2], () => mix("#5e3450", "#8a5268", rnd(), 16), 34, 7, 0, 0.6);
    c.fillStyle = "#f3d3a8"; c.fillRect(0, QUAY - 28, WIDTH, 6);
  }),
};

declare global { interface Window { paint(name: string): string[] } }
/** Returns the layer as lossless PNG strips no wider than 2300. */
window.paint = (name) => {
  const whole = layers[name](), out: string[] = [];
  for (let x = 0; x < whole.width; x += 2300) out.push(canvas(Math.min(2300, whole.width - x), whole.height, (c) => c.drawImage(whole, -x, 0)).toDataURL("image/png"));
  return out;
};
