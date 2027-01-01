import type { DoorId, Manifest } from "../../contracts";
import { place } from "../../sky/model";

/** A recorded link between projects, or a footpath that only exists so every door can be walked to. */
export interface Route { to: DoorId; recorded: boolean }
export type Routes = Map<DoorId, Route[]>;
type Source = Pick<Manifest, "doors" | "links">;

const apart = (a: DoorId, b: DoorId) => {
  const [ax, ay] = place(a, "wide"), [bx, by] = place(b, "wide");
  return Math.hypot(ax - bx, ay - by);
};

/** Every recorded link is a road. Footpaths give each door two ways on and join the parts that links leave apart. */
export function buildRoutes({ doors, links }: Source): Routes {
  const ids = doors.map((door) => door.id);
  const routes: Routes = new Map(ids.map((id) => [id, []]));
  const join = (a: DoorId, b: DoorId, recorded: boolean) => {
    if (routes.get(a)!.some((route) => route.to === b)) return;
    routes.get(a)!.push({ to: b, recorded });
    routes.get(b)!.push({ to: a, recorded });
  };
  for (const [a, b] of links) join(a, b, true);

  const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map((b): [DoorId, DoorId] => [a, b])).sort((x, y) => apart(...x) - apart(...y));
  for (const id of ids) {
    for (const [a, b] of pairs) {
      if (routes.get(id)!.length >= 2) break;
      if (a === id || b === id) join(a, b, false);
    }
  }
  // The shortest pair that crosses from the reached part to the rest, until nothing is left out.
  for (let inside = reach(routes, ids[0]); inside.size < ids.length; inside = reach(routes, ids[0])) {
    const bridge = pairs.find(([a, b]) => inside.has(a) !== inside.has(b));
    if (!bridge) break;
    join(bridge[0], bridge[1], false);
  }
  for (const list of routes.values()) list.sort((a, b) => Number(b.recorded) - Number(a.recorded) || a.to.localeCompare(b.to));
  return routes;
}

/** Steps from one door to every door it can reach, with the first door to walk to. */
export function reach(routes: Routes, from: DoorId): Map<DoorId, { steps: number; first: DoorId | null }> {
  const found = new Map<DoorId, { steps: number; first: DoorId | null }>([[from, { steps: 0, first: null }]]);
  const queue = [from];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    const here = found.get(id)!;
    for (const { to } of routes.get(id) ?? []) {
      if (found.has(to)) continue;
      found.set(to, { steps: here.steps + 1, first: here.first ?? to });
      queue.push(to);
    }
  }
  return found;
}

/** The closest door the visitor has not opened, and which way to go. */
export function nearestDark(routes: Routes, from: DoorId, lit: ReadonlySet<DoorId>): { door: DoorId; steps: number; first: DoorId } | null {
  for (const [door, { steps, first }] of reach(routes, from)) if (first && !lit.has(door)) return { door, steps, first };
  return null;
}
