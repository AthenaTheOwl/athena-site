import type { DoorId } from "../../contracts";

/** Five painted lands. Each has one strip of hills and one strip of ground. */
export const REGIONS = ["garden", "ember", "orchard", "violet", "river"] as const;
export type Region = (typeof REGIONS)[number];

const LANDS: Record<Region, DoorId[]> = {
  garden: ["02", "08", "09", "19", "23"],
  ember: ["03", "04", "05", "06", "10"],
  orchard: ["07", "14", "15", "16", "25", "26"],
  violet: ["11", "12", "17", "18"],
  river: ["13", "20", "21", "22", "24"],
};
export const regionOf = (door: DoorId): Region => REGIONS.find((name) => LANDS[name].includes(door)) ?? "violet";

export const WIDTH = 2600;
/** The road surface. The painter in art/paint.mjs uses the same curve. */
export const groundAt = (x: number): number => 716 + 14 * Math.sin(x * 0.004);
