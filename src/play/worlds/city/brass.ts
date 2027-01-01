// Small drawing tools shared by the street and the machines.
export type G = CanvasRenderingContext2D;
export const INK = { enamel: "#0d3b3c", milk: "#fbeccb", brass: "#e0a93f", ox: "#a3283a", rose: "#ec8f7f", dark: "#2c1830", mint: "#8ff5dd", copper: "#c9785a", shade: "#5a3a10" };
export const POSTER = '"Bodoni MT Condensed","Bodoni 72",Didot,"Playfair Display",Georgia,serif';
export const TEXT = '"Sitka Text",Constantia,Charter,Georgia,serif';
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k); };

export function box(g: G, x: number, y: number, w: number, h: number, r: number | number[], fill?: string) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
}
export function dot(g: G, x: number, y: number, r: number, fill: string) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
export function line(g: G, points: number[][], colour: string, width: number) {
  g.strokeStyle = colour; g.lineWidth = width; g.lineJoin = g.lineCap = "round";
  g.beginPath(); for (const [x, y] of points) g.lineTo(x, y); g.stroke();
}
export function words(g: G, text: string, x: number, y: number, size = 16, colour: string = INK.milk, align: CanvasTextAlign = "center", font = TEXT) {
  g.font = `${size}px ${font}`; g.textAlign = align; g.textBaseline = "alphabetic"; g.fillStyle = colour; g.fillText(text, x, y);
}
export function glow(g: G, x: number, y: number, r: number, colour: string, alpha = 1) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, colour); light.addColorStop(1, `${colour.slice(0, 7)}00`);
  g.save(); g.globalAlpha = alpha; g.fillStyle = light; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}
export function plate(g: G, x: number, y: number, text: string, size: number, back: string = INK.enamel, ink: string = INK.milk) {
  g.font = `${size}px ${POSTER}`;
  const w = g.measureText(text).width + size * 1.1, h = size * 1.35;
  box(g, x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, h * 0.35, INK.brass);
  box(g, x - w / 2, y - h / 2, w, h, h * 0.3, back);
  words(g, text, x, y + size * 0.32, size, ink, "center", POSTER);
}
export function gear(g: G, x: number, y: number, r: number, teeth: number, angle: number, colour: string, dark: string, spokes = 5) {
  const high = r * 1.14, half = Math.PI / teeth;
  g.save(); g.translate(x, y); g.rotate(angle); g.fillStyle = colour; g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const at = i * 2 * half;
    for (const [turn, reach] of [[-0.55, r], [-0.3, high], [0.3, high], [0.55, r]]) g.lineTo(Math.cos(at + half * turn) * reach, Math.sin(at + half * turn) * reach);
  }
  g.closePath(); g.moveTo(r * 0.72, 0); g.arc(0, 0, r * 0.72, 0, 7, true); g.fill("evenodd");
  g.strokeStyle = colour; g.lineWidth = r * 0.13;
  for (let i = 0; i < spokes; i++) { const at = (i / spokes) * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(at) * r * 0.75, Math.sin(at) * r * 0.75); g.stroke(); }
  g.beginPath(); g.arc(0, 0, r * 0.24, 0, 7); g.fill();
  g.fillStyle = dark; g.beginPath(); g.arc(0, 0, r * 0.1, 0, 7); g.fill();
  g.restore();
}
const kept = new Map<string, HTMLCanvasElement>();
/** Paints something once, then stamps it centred on a point. For shapes the street repeats in every frame. */
export function stamp(g: G, key: string, size: number, x: number, y: number, angle: number, paint: (g: G) => void) {
  let sheet = kept.get(key);
  if (!sheet) {
    sheet = document.createElement("canvas"); sheet.width = sheet.height = Math.ceil(size * 1.5);
    const on = sheet.getContext("2d")!; on.scale(1.5, 1.5); on.translate(size / 2, size / 2); paint(on); kept.set(key, sheet);
  }
  g.save(); g.translate(x, y); if (angle) g.rotate(angle); g.drawImage(sheet, -size / 2, -size / 2, size, size); g.restore();
}
/** Where a gear stands after some seconds. A slipping gear winds forward and drops back, so it never gets round. */
export function turning(time: number, state: "smooth" | "slips" | "stopped", speed = 1): number {
  if (state === "stopped") return 0;
  if (state === "smooth") return time * speed;
  const beat = (time * 0.9) % 1;
  return (beat < 0.7 ? beat / 0.7 : 1 - (beat - 0.7) / 0.3) * 0.35 * speed;
}
