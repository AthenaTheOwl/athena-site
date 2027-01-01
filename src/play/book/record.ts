import type { DoorId, PlayEvent, SoundWorld } from "../contracts";

export interface Visit { door: DoorId; t: string; world: SoundWorld; how: "opened" | "stop" }
type Of<K extends PlayEvent["k"]> = Extract<PlayEvent, { k: K }>;

/**
 * The first visit to each door, oldest first. Opening a door page counts, and so does reading
 * the evidence at a job's stop. The sky and the book both use this, so they always agree.
 */
export function visits(log: readonly PlayEvent[]): Map<DoorId, Visit> {
  const found = new Map<DoorId, Visit>();
  for (const event of inOrder(log)) {
    if (event.k !== "door.opened" && event.k !== "job.step") continue;
    if (!found.has(event.door)) found.set(event.door, { door: event.door, t: event.t, world: event.world, how: event.k === "door.opened" ? "opened" : "stop" });
  }
  return found;
}

export function eventsOf<K extends PlayEvent["k"]>(log: readonly PlayEvent[], kind: K): Of<K>[] {
  return inOrder(log).filter((event): event is Of<K> => event.k === kind);
}

/** Two tabs can write out of order, so sort by time and keep the written order for ties. */
function inOrder(log: readonly PlayEvent[]): PlayEvent[] {
  return [...log].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
}

export const PLACE: Record<SoundWorld, string> = {
  deck: "on the deck", city: "in the city", road: "on the road", page: "from a page",
};
