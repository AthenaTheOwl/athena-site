import { describe, expect, it } from "vitest";
import { MACHINES, startValues, type Values } from "./machines";
import { FEE_FLIP } from "./model";

const files = import.meta.glob<{ id: string; calls: { id: string }[] }>("../../../data/play/machines/*.json", { eager: true, import: "default" });
const copy = Object.values(files);

/** A spread of settings for each machine, edges included. */
const settings: Record<string, Values[]> = {
  "shortfall-fee": [0, 17, 35, 54, 55, 56, 65, 100].flatMap((fee) => [310, 350, 400].map((minimum) => ({ fee, minimum }))),
  "delivery-plan": [0, 25, 50, 60, 65, 70, 100].flatMap((share) => [1, 2, 3, 7, 30].map((days) => ({ share, days }))),
  warehouses: [1, 0b01001000, 0b10001010, 0b00010100, 255].flatMap((open) => [0, 17, 18, 43, 44, 100].map((share) => ({ open, share }))),
  "two-fits": [0, 1].flatMap((half) => [1, 30, 128, 365].map((lag) => ({ half, lag }))),
};

describe.each(MACHINES.map((m) => [m.id, m] as const))("%s", (id, machine) => {
  const calls = copy.find((c) => c.id === id)!.calls.map((c) => c.id);
  it("has copy for the same calls", () => { expect(calls.length).toBeGreaterThanOrEqual(3); });
  it("answers each call differently, with a figure, at every setting", () => {
    for (const v of [startValues(machine), ...settings[id]]) {
      const replies = calls.map((c) => machine.judge(v, c).reply);
      if (!(id === "shortfall-fee" && v.fee === FEE_FLIP)) expect(new Set(replies).size, JSON.stringify(v)).toBe(calls.length);
      for (const text of [...replies, machine.reading(v)]) {
        expect(text, JSON.stringify(v)).toMatch(/\d/);
        expect(text, JSON.stringify(v)).not.toMatch(/undefined|NaN|null|\u2014/);
      }
    }
  });
  it("never calls every answer right, and always has a best one", () => {
    for (const v of [startValues(machine), ...settings[id]]) {
      const outcomes = calls.map((c) => machine.judge(v, c).outcome);
      expect(outcomes.every((o) => o === "right"), JSON.stringify(v)).toBe(false);
      expect(outcomes.some((o) => o !== "wrong"), JSON.stringify(v)).toBe(true);
    }
  });
});

describe("delivery copy", () => {
  it("is right that a new plan only shifts Ar Raqqa from Aleppo to Gaziantep", async () => {
    const { default: data } = await import("./data/delivery.json");
    const tons = (flows: (string | number)[][]) => new Map(flows.map(([a, b, t]) => [`${a} to ${b}`, t as number]));
    const before = tons(data.baseFlows);
    for (const row of data.rows) {
      const after = tons(row.flows), moved = [...new Set([...before.keys(), ...after.keys()])].filter((k) => Math.abs((after.get(k) ?? 0) - (before.get(k) ?? 0)) > 0.05);
      expect(moved.sort()).toEqual(row.keep > row.replan ? ["Aleppo to Ar Raqqa", "Gaziantep to Ar Raqqa"] : []);
      if (moved.length) expect(after.get("Gaziantep to Ar Raqqa")!).toBeGreaterThan(before.get("Gaziantep to Ar Raqqa")!);
      expect(row.unserved).toBe(0);
    }
  });
});
