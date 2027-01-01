import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { readingReply, readings, shipped, signed, statements } from "./model";
import meta from "../../../data/play/playables/turbine-shipments.json";

test("the dated loop record distinguishes shipments from orders and reservations", () => {
  const essay = readFileSync(`src/pages/essays/${meta.essay}.mdx`, "utf8");
  expect(essay).toContain(`${shipped} GW shipped in a quarter against ${signed} GW of orders and reservations signed`);
  expect(essay).toContain(meta.sources[0].url);
  expect(readings.difference.label).toBe(`${signed - shipped} GW`);
  expect(readings.shipped.label).toBe(`${shipped} GW`);
  expect(readings.signed.label).toBe(`${signed} GW`);
});

test("each reading and each report gets its own explanation", () => {
  expect(new Set([readingReply("signed"), readingReply("shipped"), readingReply("difference")]).size).toBe(3);
  expect(new Set(Object.values(statements).map(item => item.reply)).size).toBe(3);
  expect(statements.open.reply).toContain("meter reading");
});
