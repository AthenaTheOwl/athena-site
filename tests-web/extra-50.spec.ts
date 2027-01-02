// SPDX-License-Identifier: MIT
import { expect, test, type Page } from "@playwright/test";

const route = "/play/extra-50/";

async function calls(page: Page) {
  return page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("athena.play") ?? '{"log":[]}');
    return save.log.filter((event: { k: string }) => event.k === "call.made");
  });
}

for (const deal of [
  { label: "Keep the $65 fee", call: "keep", profit: "$850", alternative: "$1,000" },
  { label: "Cut the fee to $20", call: "cut", profit: "$1,000", alternative: "$850" },
]) {
  test(`${deal.label} saves one call through replay and reload`, async ({ page }) => {
    const offer = page.locator('[data-screen="offer"]');
    const confidence = page.locator('[data-screen="confidence"]');
    const result = page.locator('[data-screen="result"]');
    const receipt = page.locator('[data-screen="receipt"]');
    const choice = offer.getByRole("button", { name: deal.label, exact: true });
    await page.goto(route);
    await expect(offer.getByText("Options", { exact: true })).toBeVisible();
    await choice.focus();
    await page.keyboard.press("Enter");
    await confidence.getByRole("button", { name: "Back" }).press("Enter");
    await expect(offer).toBeVisible();
    expect(await calls(page)).toEqual([]);

    await choice.press("Enter");
    for (const name of ["50%", "60%", "80%", "95%"]) {
      await expect(confidence.locator("option",{hasText:name})).toHaveCount(1);
    }
    expect(await calls(page)).toEqual([]);
    await confidence.locator("select").selectOption({ label:"80%" });
    await confidence.getByText("Sign call").press("Space");
    await expect(result).toContainText(deal.profit);
    await result.getByRole("button", { name: "Take the buyer’s seat" }).press("Enter");
    const buyer=page.locator("[data-screen=buyer]");
    for (const amount of ["$500","$1,750","$1,900","$250","$1,500"]) await expect(buyer).toContainText(amount);
    await buyer.getByText("See receipt").press("Enter");
    await expect(receipt).toContainText(deal.label);
    await expect(receipt).toContainText("80%");
    await expect(receipt).toContainText("$150");
    await expect(receipt).toContainText(/\?/);
    const dial=receipt.getByRole("slider");
    await dial.press("Home");
    for(let i=0;i<17;i++) await dial.press("ArrowRight");
    await expect(receipt.locator("[data-answer]")).toContainText("Both deals pay the same.");
    await dial.press("ArrowLeft");
    await expect(receipt.locator("[data-answer]")).toContainText("full shipment wins");
    await dial.press("End");
    await expect(receipt.locator("[data-answer]")).toContainText("Fees win");
    await expect(receipt.locator("[data-door]")).toHaveAttribute("href","/doors/17/#case-extra-50-"+deal.call);
    const saved = await calls(page);
    expect(saved).toMatchObject([
      { k: "call.made", subject: "machine:extra-50", call: deal.call, confidence: 2 },
    ]);

    await receipt.getByRole("button", { name: "Try the other deal" }).press("Enter");
    await expect(result).toContainText(deal.alternative);
    expect(await calls(page)).toEqual(saved);
    await page.reload();
    await expect(receipt).toBeVisible();
    await expect(receipt).toContainText(deal.label);
    expect(await calls(page)).toEqual(saved);
    await page.goto("/play/book/");
    const field = page.locator('[data-subject="machine:extra-50"]');
    await expect(field).toContainText("80%");
    await field.getByRole("link").click();
    await expect(page).toHaveURL(/\/play\/extra-50\/$/);
    await page.waitForLoadState("load");
    await expect(receipt).toBeVisible();
    await expect(receipt).toContainText(deal.label);
    expect(await calls(page)).toEqual(saved);
  });
}

test.describe("On a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });

  test("Just read shows both outcomes without recording a call", async ({ page }) => {
    await page.goto(route);
    await page.getByText("Just read", { exact: true }).click();
    const read = page.locator('[data-screen="read"]');
    await expect(read).toContainText("$850");
    await expect(read).toContainText("$1,000");
    await expect(read).toContainText("$150");
    expect(await calls(page)).toEqual([]);
    await page.getByText("Try it unscored").click();
    await page.getByText("Cut the fee to $20", { exact: true }).first().click();
    await page.getByText("Take the buyer’s seat").click();
    await page.getByText("See receipt").click();
    await expect(page.locator("[data-screen=receipt]")).toContainText("Unscored");
    expect(await calls(page)).toEqual([]);
  });

  test.describe("Without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("both outcomes are readable", async ({ page }) => {
      await page.goto(route);
      const body = page.locator("body");
      await expect(body).toContainText("$850", { useInnerText: true });
      await expect(body).toContainText("$1,000", { useInnerText: true });
      await expect(body).toContainText("$150", { useInnerText: true });
    });
  });
});

test("an even chance is a signed prediction and the dial cannot overwrite it", async({page}) => {
  await page.goto(route);
  await page.locator("[data-deal=keep]").click();
  await page.locator("[data-level]").selectOption("0");
  await page.locator("[data-sign]").click();
  await page.locator("[data-change]").click();
  await page.locator("[data-receipt]").click();
  await page.locator("#offer").press("Home");
  await page.reload();
  await expect(page.locator("[data-signed]")).toContainText("50%");
  await expect(page.locator("#offer")).toHaveValue("20");
  expect(await calls(page)).toMatchObject([{confidence:0,call:"keep",figures:{fee:65,certaintyPercent:50,correct:0}}]);
  await page.goto("/play/book/");
  await expect(page.locator(".book-calibration").first()).toContainText("At 50% confidence, 0 of 1 held up.");
});

test("arriving at Door 17 from the signed receipt fills its field exactly once", async ({ page }) => {
  await page.goto(route);
  await page.locator("[data-deal=keep]").click();
  await page.locator("[data-level]").selectOption("0");
  await page.locator("[data-sign]").click();
  await page.locator("[data-change]").click();
  await page.locator("[data-receipt]").click();
  const entries=() => page.evaluate(()=>JSON.parse(localStorage.getItem("athena.play")!).log.map((e:{k:string})=>e.k));
  expect(await entries()).toEqual(["call.made"]);
  await page.locator("[data-door]").click();
  await expect(page.locator("#case-extra-50-keep")).toBeVisible();
  await expect.poll(entries).toEqual(["call.made","door.opened"]);
  await page.reload();
  await page.goto("/play/book/");
  await expect(page.locator('.book-field[data-door="17"]')).toContainText("Opened");
  expect(await entries()).toEqual(["call.made","door.opened"]);
});

test("reading the case file first can lead only to practice", async ({page}) => {
  await page.goto("/doors/17/");
  await page.getByRole("link",{name:"Open The extra 50"}).click();
  await page.getByText("Try it unscored").click();
  await page.locator("[data-deal=cut]").click();
  await expect(page.locator("[data-change]")).toBeVisible();
  expect(await calls(page)).toEqual([]);
});
