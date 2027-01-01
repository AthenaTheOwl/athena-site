import { describe, expect, it } from "vitest";
import feeChecks from "./data/fee-checks.json";
import warehouseChecks from "./data/warehouse-checks.json";
import {
  delivery, FEE_FLIP, fee, fit, judgeDelivery, judgeFee, judgeFit, judgeWarehouses, maskOf, replanPaysFrom, SITE_COUNT, warehouses,
} from "./model";

describe("shortfall fee", () => {
  it.each(feeChecks.cases)("matches the lab's engine at fee $fee, commitment $minimum", ({ fee: f, minimum, best, atDemand, atMinimum }) => {
    const run = fee(f, minimum);
    expect([run.small.buyer, run.small.supplier]).toEqual(atDemand);
    expect([run.full.buyer, run.full.supplier]).toEqual(atMinimum);
    // The engine tried every whole order from 0 to 500. These are the ones that paid the buyer most.
    expect(run.tie ? [run.small.quantity, run.full.quantity] : [run.chosen.quantity]).toEqual(best);
  });
  it.each(feeChecks.published)("matches the lab's own test at $$fee", ({ fee: f, rows }) => {
    const run = fee(f, 350);
    expect([run.small, run.full].map(({ quantity, payment, buyer, supplier, joint }) => ({ quantity, payment, buyer, supplier, joint }))).toEqual(rows);
  });
  it("loses the pair $1,900 past the flip, which sits at $55 for any commitment", () => {
    expect(FEE_FLIP).toBe(55);
    expect(fee(65, 350).lost).toBe(1900);
    expect(fee(54, 350).lost).toBe(0);
    for (const minimum of [310, 350, 400]) expect([fee(54, minimum).chosen.quantity, fee(56, minimum).chosen.quantity]).toEqual([300, minimum]);
  });
  it("names fees that leave both parties better off than a flipped one", () => {
    const { betterFrom, betterTo } = fee(65, 350);
    expect([betterFrom, betterTo]).toEqual([18, 54]);
    for (const f of [betterFrom, betterTo]) {
      expect(fee(f, 350).chosen.buyer).toBeGreaterThan(fee(65, 350).chosen.buyer);
      expect(fee(f, 350).chosen.supplier).toBeGreaterThan(fee(65, 350).chosen.supplier);
    }
    expect(fee(17, 350).chosen.supplier).toBe(fee(65, 350).chosen.supplier);
  });
  it("rewards a different call on each side of the flip", () => {
    expect(judgeFee(fee(35, 350), "moves-money")).toBe("right");
    expect(judgeFee(fee(35, 350), "both-lose")).toBe("wrong");
    expect(judgeFee(fee(65, 350), "both-lose")).toBe("right");
    expect(judgeFee(fee(65, 350), "moves-money")).toBe("wrong");
    expect(judgeFee(fee(65, 350), "protects")).toBe("wrong");
    expect(judgeFee(fee(55, 350), "both-lose")).toBe("partly");
  });
});

describe("delivery plan", () => {
  // Printed by `python -m reports.syria_diesel` in the source repo, with $250 and 7 days.
  it.each([
    [0, 31046.32, 31046.32, null, -250],
    [25, 31371.68, 31371.68, null, -250],
    [50, 31697.04, 31696.73, 807, -247.83],
    [100, 32347.76, 32228.83, 3, 582.51],
  ])("matches the source report at a %i%% fuel share", (share, keep, replan, breakEven, net) => {
    expect(delivery(share, 7)).toMatchObject({ keep, replan, breakEven, net });
  });
  it("flips with the days as well as the share", () => {
    expect(delivery(100, 2).net).toBeLessThan(0);
    expect(delivery(100, 3).net).toBeGreaterThan(0);
    expect(judgeDelivery(delivery(100, 2), "keep")).toBe("right");
    expect(judgeDelivery(delivery(100, 3), "keep")).toBe("wrong");
    expect(judgeDelivery(delivery(100, 3), "change")).toBe("right");
    expect(judgeDelivery(delivery(20, 30), "change")).toBe("wrong");
  });
  it("says when the fuel figure itself decides", () => {
    expect(replanPaysFrom(7)).toBe(70); // 7 days at $44.91 beats $250, 7 at $32.57 does not
    expect(judgeDelivery(delivery(60, 7), "measure")).toBe("right");
    expect(judgeDelivery(delivery(20, 7), "measure")).toBe("wrong");
  });
});

describe("warehouses", () => {
  it.each(warehouseChecks as [string, string, number, number][])("%s plan %s at %i%% leaves %f unserved", (_, open, share, unserved) => {
    expect(warehouses(maskOf(open), share).unserved).toBeCloseTo(unserved, 3);
  });
  it("matches the published costs, room and headroom", () => {
    expect(warehouses(maskOf("00010010"), 17)).toMatchObject({ cost: 19.31, count: 2 });
    expect(warehouses(maskOf("01010001"), 100)).toMatchObject({ cost: 22.75, count: 3 });
    expect(warehouses(maskOf("00010010"), 0).room).toBeCloseTo(31.51, 2);
    expect(warehouses(maskOf("01010001"), 0).room).toBeCloseTo(48.35, 2);
    expect(warehouses(1, 100).demand).toBeCloseTo(30.304538 * (497253.25 / 406421), 5);
  });
  it("tells a fit, a short and an overbuilt plan apart", () => {
    const pair = maskOf("00010010"), three = maskOf("01010001");
    expect(judgeWarehouses(warehouses(pair, 17), "holds")).toBe("right");
    expect(judgeWarehouses(warehouses(pair, 18), "holds")).toBe("wrong");
    expect(judgeWarehouses(warehouses(pair, 18), "short")).toBe("right");
    expect(judgeWarehouses(warehouses(three, 100), "holds")).toBe("right");
    expect(judgeWarehouses(warehouses(three, 10), "too-much")).toBe("right");
    expect(judgeWarehouses(warehouses(three, 10), "holds")).toBe("partly");
    expect(judgeWarehouses(warehouses(three, 100), "too-much")).toBe("wrong");
  });
  it("finds the cheapest plan that holds", () => {
    expect(warehouses(1, 17).cheapest).toMatchObject({ open: maskOf("00010010"), cost: 19.31 });
    expect(warehouses(1, 18).cheapest.count).toBe(2);
    expect(warehouses(1, 100).cheapest).toMatchObject({ open: maskOf("01010001"), cost: 22.75 });
    expect(SITE_COUNT).toBe(8);
  });
});

describe("two fits", () => {
  // demand_side_calibration.rep and supply_side_calibration.rep print 0.99811 and 0.901714.
  it("matches the calibration reports", () => {
    expect(fit("price", 1).score).toBeCloseTo(0.99811, 4);
    expect(fit("power", 1).score).toBeCloseTo(0.901714, 4);
  });
  it("never ran the market on its own price", () => {
    expect(fit("price", 1)).toMatchObject({ switchDay: 10000, runDays: 5000, daysOnOwnPrice: 0 });
  });
  it("matches the price fit with a one day copy and nothing else", () => {
    expect(fit("price", 1).copy).toBe(0.9981);
    expect(fit("price", 1).copyMatches).toBe(true);
    expect(fit("price", 2).copyMatches).toBe(false);
    expect(fit("price", 365).copy).toBeLessThan(0.4);
  });
  it("rewards the fit that was not given its answer", () => {
    expect(judgeFit("power")).toBe("right");
    expect(judgeFit("price")).toBe("wrong");
    expect(judgeFit("neither")).toBe("partly");
  });
});
