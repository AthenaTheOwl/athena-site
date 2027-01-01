// SPDX-License-Identifier: MIT
// Orthographic layers from scripts/play/blender/city.py. Each frame uses the live music phase.
import crownUrl from "./art/clock-escapement.webp?url";
import dialUrl from "./art/clock-dial.webp?url";
import wheelUrl from "./art/clock-pinion.webp?url";

function image(url: string) {
  const sprite = new Image();
  sprite.decoding = "async";
  sprite.src = url;
  return sprite;
}

let parts: { crown: HTMLImageElement; dial: HTMLImageElement; wheel: HTMLImageElement } | undefined;

export function loadClockwork(redraw: () => void, signal: AbortSignal): void {
  parts ??= { crown: image(crownUrl), dial: image(dialUrl), wheel: image(wheelUrl) };
  for (const sprite of Object.values(parts)) {
    if (!sprite.complete) sprite.addEventListener("load", redraw, { once: true, signal });
  }
  redraw();
}

type Pen = CanvasRenderingContext2D;
function turn(g: Pen, part: HTMLImageElement, x: number, y: number, half: number, angle: number) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(part, -half, -half, half * 2, half * 2);
  g.restore();
}

export function gearWheel(g: Pen, x: number, y: number, radius: number, angle: number): boolean {
  if (!parts?.wheel.naturalWidth) return false;
  turn(g, parts.wheel, x, y, radius * 1.21 / 1.16, angle);
  return true;
}

export function clockface(g: Pen, x: number, y: number, radius: number, beat: number): boolean {
  if (!parts?.dial.naturalWidth || !parts.crown.naturalWidth) return false;
  // The forty-tooth crown advances half a tooth per tick, then locks until the next one.
  const ticks = beat * 2;
  const t = Math.min(1, (ticks - Math.floor(ticks)) * 3);
  const angle = (Math.floor(ticks) + t * t * (3 - 2 * t)) * Math.PI / 40;
  const half = radius * 1.21;
  turn(g, parts.crown, x, y, half, angle);
  g.drawImage(parts.dial, x - half, y - half, half * 2, half * 2);
  return true;
}
