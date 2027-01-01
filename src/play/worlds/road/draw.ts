import type { DoorId, LayerSpec, View, Walker } from "../../contracts";
import type { Sky } from "../../sky/model";
import { drawMark } from "./marks";
import { groundAt } from "./regions";
import type { Route } from "./routes";

type Pen = CanvasRenderingContext2D;
const MARK = { width: 600, height: 540, foot: 90, scale: 2.1 };
const canvas = (width: number, height: number): [HTMLCanvasElement, Pen] => {
  const element = document.createElement("canvas");
  element.width = width; element.height = height;
  return [element, element.getContext("2d")!];
};

/** The shape of a door with nothing inside it: a pale line around a dark middle. */
function outline(door: DoorId): HTMLCanvasElement {
  const shape = (colour: string) => {
    const [element, g] = canvas(MARK.width, MARK.height);
    g.translate(MARK.width / 2, MARK.height - MARK.foot);
    g.scale(MARK.scale, MARK.scale);
    drawMark(g, door, 1);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = colour;
    g.fillRect(0, 0, MARK.width, MARK.height);
    return element;
  };
  const [element, g] = canvas(MARK.width, MARK.height), pale = shape("#f4e6ff"), dark = shape("#2a1160");
  for (let i = 0; i < 12; i += 1) g.drawImage(pale, Math.cos(i * Math.PI / 6) * 4, Math.sin(i * Math.PI / 6) * 4);
  g.drawImage(dark, 0, 0);
  return element;
}

/** The thing at the door. In full colour once the visitor has been inside. */
export function doorLayer(door: DoorId, x: number, lit: () => boolean): LayerSpec {
  let empty: HTMLCanvasElement | null = null;
  return {
    id: "door", depth: 1,
    draw(g, view) {
      const y = groundAt(x) - 22;
      if (x + 300 < view.x || x - 300 > view.x + view.width) return;
      g.fillStyle = "rgba(42,17,96,.35)";
      g.beginPath(); g.ellipse(x, y + 4, 200, 26, 0, 0, 7); g.fill();
      if (!lit()) {
        empty ??= outline(door);
        g.drawImage(empty, x - MARK.width / 2, y - MARK.height + MARK.foot);
        return;
      }
      if (view.quality.effects) {
        const glow = g.createRadialGradient(x, y - 130, 20, x, y - 130, 300);
        glow.addColorStop(0, "rgba(255,240,170,.55)"); glow.addColorStop(1, "rgba(255,240,170,0)");
        g.fillStyle = glow; g.fillRect(x - 300, y - 430, 600, 460);
      }
      g.save();
      g.translate(x, y); g.scale(MARK.scale, MARK.scale);
      drawMark(g, door, view.motion === "reduced" ? 1 : view.time + Number(door));
      g.restore();
    },
  };
}

/** The visitor's own sky, small, above the hills. The ring marks the door they are standing at. */
export function starLayer(sky: () => Sky, here: DoorId): LayerSpec {
  let paths: { of: Sky; lines: Path2D[]; road: Path2D[] } | null = null;
  return {
    id: "stars", depth: 0,
    draw(g, view) {
      const now = sky();
      if (paths?.of !== now) paths = { of: now, lines: now.lines.map((line) => new Path2D(line.path)), road: now.road.map((leg) => new Path2D(leg)) };
      const scale = Math.min((view.width - 60) / now.width, 0.95), left = (view.width - now.width * scale) / 2;
      g.save();
      g.translate(left, 24); g.scale(scale, 0.42);
      g.lineWidth = 3; g.lineCap = "round";
      now.lines.forEach((line, i) => { g.strokeStyle = line.bright ? "rgba(255,210,87,.95)" : "rgba(200,190,255,.28)"; g.stroke(paths!.lines[i]); });
      g.strokeStyle = "rgba(255,111,181,.8)"; g.lineWidth = 6;
      for (const leg of paths.road) g.stroke(leg);
      g.restore();
      for (const star of now.stars) {
        const x = left + star.x * scale, y = 24 + star.y * 0.42, r = star.lit ? 6.5 : 3;
        g.fillStyle = star.lit ? "#fff" : star.door.world === "city" ? "#ffd257" : "#9df6ff";
        g.globalAlpha = star.lit ? 1 : 0.75;
        g.beginPath();
        for (let k = 0; k < 8; k += 1) { const a = k * Math.PI / 4 - Math.PI / 2, R = k % 2 ? r * 0.5 : r * 1.6; g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); }
        g.closePath(); g.fill();
        g.globalAlpha = 1;
        if (star.door.id === here) { g.strokeStyle = "#ff6fb5"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 17, 0, 7); g.stroke(); }
      }
    },
  };
}

/** A post with one board for each way on. Gold boards are recorded links. */
export function signLayer(x: number, routes: Route[], lit: () => ReadonlySet<DoorId>): LayerSpec {
  return {
    id: "sign", depth: 1,
    draw(g) {
      const foot = groundAt(x) - 20, rows = Math.ceil(routes.length / 2), top = foot - 96 - rows * 48, seen = lit();
      g.fillStyle = "rgba(42,17,96,.35)"; g.beginPath(); g.ellipse(x, foot + 2, 60, 10, 0, 0, 7); g.fill();
      g.fillStyle = "#5a2a4a"; g.beginPath(); g.roundRect(x - 9, top - 16, 18, foot - top + 16, 7); g.fill();
      g.font = '700 30px "Segoe UI", system-ui, sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
      routes.forEach((route, i) => {
        const side = i % 2 ? 1 : -1, y = top + Math.floor(i / 2) * 48, near = x + side * 6, far = x + side * 104;
        g.fillStyle = route.recorded ? "#ffd257" : "#e9d8c4";
        g.beginPath(); g.moveTo(near, y); g.lineTo(far, y); g.lineTo(far + side * 20, y + 20); g.lineTo(far, y + 40); g.lineTo(near, y + 40); g.closePath(); g.fill();
        g.strokeStyle = "#5a2a4a"; g.lineWidth = 3; g.stroke();
        g.fillStyle = "#2a1160"; g.fillText(route.to, x + side * 52, y + 21);
        if (seen.has(route.to)) { g.beginPath(); g.arc(x + side * 92, y + 20, 7, 0, 7); g.fillStyle = "#b3125e"; g.fill(); }
      });
    },
  };
}

/** The visitor: a red cloak, a hood and a lantern. Feet at the walker's point. */
export function drawVisitor(g: Pen, walker: Walker, view: View): void {
  const step = walker.moving ? walker.x * 0.045 : 0, bob = Math.abs(Math.sin(step)) * 2;
  const shape = (colour: string, path: () => void) => { g.fillStyle = colour; g.beginPath(); path(); g.fill(); };
  g.save();
  g.translate(walker.x, walker.y + 8);
  g.scale(1.9 * walker.facing, 1.9);
  shape("rgba(42,17,96,.35)", () => g.ellipse(0, 1, 18, 5, 0, 0, 7));
  g.lineCap = "round"; g.strokeStyle = "#2a1160"; g.lineWidth = 6;
  g.beginPath(); g.moveTo(-4, -18); g.lineTo(-4 + Math.sin(step) * 8, -2); g.moveTo(4, -18); g.lineTo(4 - Math.sin(step) * 8, -2); g.stroke();
  g.translate(0, -bob);
  shape("#ff3f5a", () => { g.moveTo(-8, -58); g.quadraticCurveTo(-24 - Math.sin(step * 0.6) * 3, -30, -21, -9); g.quadraticCurveTo(0, -3, 16, -10); g.quadraticCurveTo(15, -36, 8, -58); });
  shape("#ff7a6a", () => { g.moveTo(1, -58); g.lineTo(8, -58); g.quadraticCurveTo(15, -36, 16, -10); g.lineTo(6, -8); });
  shape("#ff3f5a", () => { g.arc(0, -66, 14, 0, 7); g.moveTo(-12, -72); g.lineTo(-24, -78); g.lineTo(-10, -60); });
  shape("#ffd9b0", () => g.arc(4, -65, 9, 0, 7));
  shape("#2a1160", () => g.arc(7, -66, 1.7, 0, 7));
  g.strokeStyle = "#7a2f12"; g.lineWidth = 3; g.beginPath(); g.moveTo(15, -2); g.lineTo(19, -78); g.lineTo(30, -76); g.stroke();
  if (view.quality.effects) {
    const glow = g.createRadialGradient(30, -64, 1, 30, -64, 40);
    glow.addColorStop(0, "rgba(255,244,170,.9)"); glow.addColorStop(1, "rgba(255,220,90,0)");
    g.fillStyle = glow; g.fillRect(-10, -104, 80, 80);
  }
  shape("#fff6c0", () => g.ellipse(30, -66, 5.5, 8, 0, 0, 7));
  g.restore();
}
