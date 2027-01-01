import { expect, test } from "vitest";
import meta from "../../../data/play/playables/approved-load.json";
import grid from "../../worlds/deck/data/grid.json";
import { change, claims, entries, gap, november, october } from "./model";

test("the two monthly readings and the displayed citation use the deck's pinned ERCOT report", () => {
  expect(meta.sources[1].commit).toBe(grid.from.commit);
  expect(meta.sources[1].url).toContain(`/blob/${grid.from.commit}/${grid.from.path}`);
  expect(october).toMatchObject({ approved: 9456, drawn: 5115 });
  expect(november).toMatchObject({ approved: 9456, drawn: 4833 });
  expect(change).toBe(-282);
  expect(gap).toBe(4623);
});

test("every number and every inference gets a distinct answer", () => {
  expect(entries.peaks.label).toBe("4,833 MW");
  expect(entries.prior.label).toBe("5,115 MW");
  expect(entries.approval.label).toBe("9,456 MW");
  expect(new Set(Object.values(entries).map(item => item.reply)).size).toBe(3);
  expect(new Set(Object.values(claims).map(item => item.reply)).size).toBe(3);
  expect(claims.household.reply).toContain("tariff");
  expect(claims.coincident.reply).toContain("same interval");
});
