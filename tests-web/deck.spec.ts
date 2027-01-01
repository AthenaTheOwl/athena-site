import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Each test walks the scene through a whole job, which takes a while on a busy machine.
test.slow();

const panel = (page: Page) => page.locator(".deck-panel");
const press = (page: Page, name: string) => panel(page).getByRole("button", { name, exact: true }).click();
const title = (page: Page, name: string | RegExp) => expect(panel(page).getByRole("heading", { level: 2, name })).toBeVisible({ timeout: 15_000 });
const log = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("athena.play") ?? '{"log":[]}').log as Record<string, unknown>[]);

async function open(page: Page, query = "") {
  await page.goto(`/play/deck/${query}`);
  await expect(page.locator("[data-play-world=deck][data-ready]")).toBeAttached();
}
async function threeStops(page: Page) {
  await title(page, "What was approved, and what was drawn");
  const route = page.getByRole("list", { name: "Assignment progress" });
  await expect(route.locator("[aria-current]")).toContainText("Power meters");
  await press(page, "Commit this plan");
  await expect(panel(page)).toContainText("Next → Chip suppliers");
  await expect(panel(page)).toContainText("They drew 4,833 MW. You had at least 2,167 MW standing idle.");
  await press(page, "Log this reading");
  await title(page, "Who the chips have to come through");
  await expect(route.locator("[aria-current]")).toContainText("Chip suppliers");
  await expect(route.locator(".saved")).toHaveCount(1);
  await press(page, "ASML");
  await expect(panel(page)).toContainText("Without ASML, TSMC still leads");
  await press(page, "TSMC");
  await expect(panel(page)).toContainText("Samsung Foundry 100, GlobalFoundries 98");
  await press(page, "Log this reading");
  await title(page, "How old the news is");
  await expect(route.locator("[aria-current]")).toContainText("News desk");
  await panel(page).getByText("Check publication date").click();
  await expect(panel(page).getByText(/publisher dated this story August 5, 2026/)).toBeVisible();
  for (const next of ["Next headline", "Next headline", "Next headline", "Next headline", "See the week's count"]) {
    await press(page, "Run it");
    await press(page, next);
  }
  await expect(panel(page)).toContainText("You got 2 of 5.");
  await press(page, "Log this reading");
  await title(page, "Is the buildout real?");
  await expect(route.locator(".saved")).toHaveCount(3);
  await expect(route.locator("[aria-current]")).toContainText("Your verdict");
  await expect(panel(page)).toContainText("Which claim would you publish?");
}

test("a wrong call and a right call get different answers, and the case file opens", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await open(page);
  await press(page, "Take this job");
  await threeStops(page);

  await press(page, "Real, at the size that was approved");
  await press(page, "Sure");
  await title(page, "The evidence is against you");
  await expect(panel(page)).toContainText("The meters do not support that.");
  await expect(panel(page)).toContainText("A sure call against the evidence");
  await expect(panel(page).getByRole("button", { name: "Check stop 1 again" })).toBeVisible();

  await press(page, "Change the call");
  await press(page, "Real, and about half the approved size so far");
  await press(page, "Not sure");
  await title(page, "The evidence is with you");
  await expect(panel(page)).toContainText("which is 51 percent");
  await expect(panel(page)).not.toContainText("The meters do not support that.");

  const calls = (await log(page)).filter((event) => event.k === "call.made");
  expect(calls).toMatchObject([
    { subject: "job:buildout", call: "as-approved", confidence: 3, outcome: "wrong", doors: ["22", "12", "18"] },
    { subject: "job:buildout", call: "half-built", confidence: 1, outcome: "right", figures: { "Your plan (MW)": 7000, "Drawn (MW)": 4833 } },
  ]);
  await panel(page).getByRole("link", { name: "Open the case file at door 22" }).click();
  await expect(page).toHaveURL(/\/doors\/22\/#case-buildout-half-built$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("grid-silicon");
  await expect(page.locator(".case :target")).toContainText("which is 51 percent");
  await expect(page.locator(".case dl > div:visible")).toHaveCount(1);
  expect(errors).toEqual([]);
  await open(page);
  await press(page, "Replay from the first door");
  await title(page, "What was approved, and what was drawn");
  await expect(page.locator(".deck-path .saved")).toHaveCount(0);
  expect((await log(page)).filter((event) => event.k === "call.made")).toHaveLength(2);
});

test("the whole job works from the keyboard", async ({ page }) => {
  await open(page);
  const use = async (name: string | RegExp) => { await panel(page).getByRole("button", { name }).focus(); await page.keyboard.press("Enter"); };
  await title(page, /Is the buildout real\?|Questions open/);
  await page.keyboard.press("1");
  await title(page, "What was approved, and what was drawn");
  await page.getByLabel("How much power do you get ready for them?").focus();
  for (let i = 0; i < 5; i += 1) await page.keyboard.press("ArrowRight");
  await use("Commit this plan");
  await expect(panel(page)).toContainText("at least 2,667 MW standing idle");
  await use("Log this reading");
  await title(page, "Who the chips have to come through");
  await use("TSMC");
  await use("Log this reading");
  await title(page, "How old the news is");
  // The heading is visible while the headline module is still loading.
  await expect(panel(page).getByRole("button", { name: "Hold it" })).toBeVisible();
  for (const key of ["2", "1", "2", "1", "2"]) {
    await page.keyboard.press(key);
    await use(/Next headline|See the week's count/);
  }
  await expect(panel(page)).toContainText("You got 5 of 5.");
  await use("Log this reading");
  await title(page, "Is the buildout real?");
  await page.keyboard.press("3");
  await title(page, "How sure are you?");
  await page.keyboard.press("2");
  await title(page, "The evidence is against you");
  await expect(panel(page)).toContainText("Paper does not draw power.");
});

test("leaving before saying how sure saves no call", async ({ page }) => {
  await open(page, "?job=buildout");
  await threeStops(page);
  await press(page, "Mostly paper");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  expect((await log(page)).some((event) => event.k === "call.made")).toBe(false);
});

test("a reload picks the job up at the next stop", async ({ page }) => {
  await open(page, "?job=buildout");
  await title(page, "What was approved, and what was drawn");
  await press(page, "Commit this plan");
  await press(page, "Log this reading");
  await title(page, "Who the chips have to come through");
  await open(page);
  await press(page, "Carry on at stop 2");
  await title(page, "Who the chips have to come through");
  expect((await log(page)).filter((event) => event.k === "job.taken")).toHaveLength(1);
});

test("the job can be finished without the picture, on a phone, with storage blocked", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }));
  await open(page);
  await page.getByRole("button", { name: "Work without the picture" }).click();
  await expect(page.locator(".stage")).toHaveCount(0);
  await press(page, "Take this job");
  await threeStops(page);
  await expect(panel(page)).not.toContainText("windows");
  await press(page, "Mostly paper");
  await press(page, "Fairly sure");
  await title(page, "The evidence is against you");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("every screen of the job passes the accessibility scan", async ({ page }) => {
  const scan = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).include("main").analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${where}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
  };
  await open(page, "?job=buildout");
  await title(page, "What was approved, and what was drawn");
  await scan("stop 1");
  await press(page, "Commit this plan");
  await scan("stop 1 answer");
  await press(page, "Log this reading");
  await title(page, "Who the chips have to come through");
  await press(page, "TSMC");
  await scan("stop 2");
  await press(page, "Log this reading");
  await title(page, "How old the news is");
  await press(page, "Run it");
  await scan("stop 3");
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("the job, its sources and every answer are on the page", async ({ page }) => {
    await page.goto("/play/deck/");
    const job = page.locator("#text-buildout");
    await expect(job).toContainText("4,833 MW");
    await expect(job.getByRole("link", { name: /ERCOT Monthly Operational Overview/ })).toBeVisible();
    await job.getByText("Mostly paper").click();
    await expect(job).toContainText("Paper does not draw power.");
    await expect(job.getByRole("link", { name: "Open the case file at door 22" })).toHaveAttribute("href", "/doors/22/#case-buildout-paper");
  });
});
