import { expect, test } from "vitest";
import { darkReply, exposed, fixReply, links, parts, reach, vendors } from "./model";

test("the board has twelve nodes and every link joins two of them", () => {
  const ids = new Set(parts.map((p) => p.id));
  expect(ids.size).toBe(12);
  for (const [a, b] of links) expect(ids.has(a) && ids.has(b)).toBe(true);
});
test("one film maker sits under all three substrate makers", () => {
  expect(links.filter(([a]) => a === "ajinomoto").map(([, b]) => b)).toEqual(["ibiden", "unimicron", "shinko"]);
  expect([...reach("ajinomoto")]).toEqual(expect.arrayContaining(["gb200", "instinct"]));
  expect(reach("ajinomoto").has("tenstorrent")).toBe(false);
});
test("the lithography maker reaches every vendor", () => {
  expect(exposed(vendors, "asml")).toEqual(vendors);
});
test("replies depend on what was bought, what failed and what was fixed", () => {
  expect(new Set([darkReply(["gb200"], "ajinomoto"), darkReply(["gb200", "instinct"], "ajinomoto"), darkReply(["tenstorrent"], "ajinomoto"), darkReply(vendors, "ajinomoto"), darkReply(vendors, "asml")]).size).toBe(5);
  expect(new Set((["vendor", "tier", "stock", "file"] as const).map((f) => fixReply(f, ["gb200"], "ajinomoto"))).size).toBe(4);
  expect(fixReply("vendor", ["gb200"], "ajinomoto")).toContain("AMD Instinct");
  expect(fixReply("vendor", ["gb200", "instinct"], "ajinomoto")).toContain("no proof");
});
