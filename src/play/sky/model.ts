import { visits, eventsOf, type Visit } from "../book/record";
import type { DoorEntry, DoorId, Manifest, PlayEvent } from "../contracts";
import { count, plainName } from "./names";

export type Shape = "wide" | "tall";
export interface Star { door: DoorEntry; x: number; y: number; lit: boolean; visit?: Visit }
export interface Line { a: DoorId; b: DoorId; path: string; bright: boolean }
export interface Sky {
  width: number; height: number;
  stars: Star[]; lines: Line[];
  /** Road legs the visitor walked, as curves. */
  road: string[];
  lit: number; bright: number;
  /** Doors with no recorded link. They are drawn without lines. */
  unlinked: DoorId[];
}

// Places on a 1600 by 660 field. Linked doors sit near each other.
const PLACES: Record<DoorId, [number, number]> = {
  "02": [110, 145], "03": [1255, 180], "04": [1420, 275], "05": [1285, 395], "06": [1455, 500],
  "07": [262, 362], "08": [415, 90], "09": [235, 95], "10": [985, 260], "11": [560, 192],
  "12": [770, 295], "13": [800, 475], "14": [115, 445], "15": [265, 465], "16": [175, 542],
  "17": [1035, 120], "18": [735, 105], "19": [330, 192], "20": [420, 338], "21": [1050, 490],
  "22": [610, 370], "23": [185, 248], "24": [590, 540], "25": [92, 350], "26": [420, 540],
};
const SIZE: Record<Shape, [number, number]> = { wide: [1600, 660], tall: [560, 1500] };

/** Where a star sits. A door added later lands in the open space on the right until it gets a place. */
export function place(id: DoorId, shape: Shape): [number, number] {
  const [x, y] = PLACES[id] ?? [1130 + (Number(id) * 37) % 60, 60 + (Number(id) * 131) % 540];
  return shape === "wide" ? [x, y] : [y - 35, x - 25];
}

function curve(a: DoorId, b: DoorId, shape: Shape): string {
  const [ax, ay] = place(a, shape), [bx, by] = place(b, shape);
  const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy) || 1, bow = Math.min(20, length * 0.07);
  const mx = (ax + bx) / 2 - dy / length * bow, my = (ay + by) / 2 + dx / length * bow;
  return `M${ax} ${ay}Q${Math.round(mx)} ${Math.round(my)} ${bx} ${by}`;
}

export function readSky(manifest: Pick<Manifest, "doors" | "links">, log: readonly PlayEvent[], shape: Shape = "wide"): Sky {
  const seen = visits(log);
  const known = new Set(manifest.doors.map((door) => door.id));
  const stars = manifest.doors.map((door) => {
    const [x, y] = place(door.id, shape);
    return { door, x, y, lit: seen.has(door.id), visit: seen.get(door.id) };
  });
  const lines = manifest.links.map(([a, b]) => ({ a, b, path: curve(a, b, shape), bright: seen.has(a) && seen.has(b) }));
  const legs = new Map<string, string>();
  for (const { from, to } of eventsOf(log, "road.taken")) {
    if (known.has(from) && known.has(to) && from !== to) legs.set([from, to].sort().join("-"), curve(from < to ? from : to, from < to ? to : from, shape));
  }
  const [width, height] = SIZE[shape];
  return {
    width, height, stars, lines, road: [...legs.values()],
    lit: stars.filter((star) => star.lit).length,
    bright: lines.filter((line) => line.bright).length,
    unlinked: manifest.doors.filter((door) => !door.linked.length).map((door) => door.id),
  };
}

/** The next star in the direction of an arrow key. */
export function nextStar(stars: readonly Star[], from: DoorId, way: "left" | "right" | "up" | "down"): DoorId {
  const here = stars.find((star) => star.door.id === from);
  if (!here) return stars[0]?.door.id ?? from;
  let best = from, least = Infinity;
  for (const star of stars) {
    const dx = star.x - here.x, dy = star.y - here.y;
    const ahead = way === "left" ? -dx : way === "right" ? dx : way === "up" ? -dy : dy;
    const aside = Math.abs(way === "left" || way === "right" ? dy : dx);
    if (ahead <= 0) continue;
    const cost = ahead + aside * 2;
    if (cost < least) { least = cost; best = star.door.id; }
  }
  return best;
}

/** What the owl says about this sky: one dark star worth trying next, and why. */
export function owlOnSky(sky: Sky): { text: string; door?: DoorId } {
  const byId = new Map(sky.stars.map((star) => [star.door.id, star]));
  const dark = sky.stars.filter((star) => !star.lit);
  if (!dark.length) return { text: "Every star is lit. The count has nowhere left to go." };
  const say = (star: Star, why: string) => ({ text: `${why} Try door ${star.door.id}, ${plainName(star.door.name)}.`, door: star.door.id });
  if (!sky.lit) {
    const start = [...dark].sort((a, b) => b.door.linked.length - a.door.linked.length)[0];
    return say(start, `No star is lit yet. ${count(start.door.linked.length, "line meets", "lines meet")} at one door.`);
  }
  // The dark star that would brighten the most lines.
  const gain = (star: Star) => star.door.linked.filter((id) => byId.get(id)?.lit).length;
  const best = [...dark].sort((a, b) => gain(b) - gain(a))[0];
  if (gain(best)) return say(best, `One visit would brighten ${count(gain(best), "line")}.`);
  return say(dark[0], "No dark star touches a lit one. Start somewhere new.");
}
