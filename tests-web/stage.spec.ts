import { expect, test, type Page } from "@playwright/test";

const errors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on("console", (message) => { if (message.type() === "error") list.push(message.text()); });
  page.on("pageerror", (error) => list.push(error.message));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

const ready = (page: Page) => expect(page.locator("[data-play-world]")).toHaveAttribute("data-ready", "true");
const x = (page: Page) => page.evaluate(() => window.__sample!.x);
// Register before keydown. The browser can pass the entire sign while a slow
// runner waits for its first animation frame. Observe the prompt in the page.
const walkUntil = async (page: Page, key: string, prompt: string) => {
  const marker = page.locator(".stage-prompt");
  await marker.evaluate((node, text) => {
    const seen = new MutationObserver(() => {
      if (node.textContent !== text) return;
      seen.disconnect();
      dispatchEvent(new Event("blur")); // the engine releases held keys
    });
    seen.observe(node, { childList: true, characterData: true, subtree: true });
  }, prompt);
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(text => document.querySelector(".stage-prompt")?.textContent === text, prompt, { polling: "raf" });
  } finally {
    await page.keyboard.up(key);
  }
  await expect(marker).toHaveText(prompt);
};
const log = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("athena.play") ?? '{"log":[]}').log);

test("walk, talk and make a call using only the keyboard", async ({ page }) => {
  await page.goto("/play/sample/");
  await ready(page);
  const from = await x(page);
  await walkUntil(page, "ArrowRight", "Enter: Read the sign");
  expect(await x(page)).toBeGreaterThan(from);
  await page.keyboard.press("Enter");
  const dialogue = page.getByRole("dialog");
  await expect(dialogue).toContainText("This is a sample scene.");
  await page.keyboard.press("Escape");
  await expect(dialogue).toBeHidden();

  await walkUntil(page, "d", "Enter: Make a call");
  await page.keyboard.press("Enter");
  await expect(dialogue).toContainText("Is this scene a sample?");
  await page.keyboard.press("Enter"); // nothing is preselected
  await expect(dialogue).toContainText("Is this scene a sample?");
  await page.keyboard.press("1");
  await expect(dialogue).toContainText("How sure are you?");
  await page.keyboard.press("3");
  await expect(page.locator(".stage-live")).toHaveText("Right. It is a sample.");
  expect(await log(page)).toMatchObject([{ k: "call.made", subject: "job:sample", call: "yes", confidence: 3, outcome: "right" }]);
});

test("closing a question records nothing, and a wrong call reads differently", async ({ page }) => {
  await page.goto("/play/sample/");
  await ready(page);
  await page.getByRole("button", { name: "Make a call" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await log(page)).toEqual([]);
  await page.getByRole("button", { name: "Make a call" }).click();
  await page.getByRole("button", { name: "No, it is not" }).click();
  await page.getByRole("button", { name: "Not sure" }).click();
  await expect(page.locator(".stage-live")).toHaveText("Wrong. It is a sample.");
});

test("leaving stops the scene, and coming back starts one again", async ({ page }) => {
  await page.goto("/play/sample/");
  await ready(page);
  await page.evaluate(() => { (window as any).__same = true; });
  await page.getByRole("link", { name: "Sky" }).click();
  await expect(page.locator("h1")).toHaveText("The sky");
  await expect(page.locator("h1")).toBeFocused();
  const stopped = await page.evaluate(() => window.__sample!.frames);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__sample!.frames)).toBe(stopped);
  await page.goBack();
  await ready(page);
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.__sample!.frames)).toBeGreaterThan(5);
  expect(await page.evaluate(() => (window as any).__same)).toBe(true);
});

test("a click walks to the place", async ({ page }) => {
  await page.goto("/play/sample/");
  await ready(page);
  const from = await x(page);
  const box = (await page.locator(".stage-frame").boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.9, box.y + box.height * 0.3);
  await expect.poll(() => x(page)).toBeGreaterThan(from + 100);
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("arrows cut from place to place", async ({ page }) => {
    await page.goto("/play/sample/");
    await ready(page);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => x(page)).toBe(700);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => x(page)).toBe(1500);
  });
});

test("blocked storage still records for this visit", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
  });
  await page.goto("/play/sample/");
  await ready(page);
  await page.getByRole("button", { name: "Make a call" }).click();
  await page.getByRole("button", { name: "Yes, it is" }).click();
  await page.getByRole("button", { name: "Fairly sure" }).click();
  await expect(page.locator(".stage-live")).toHaveText("Right. It is a sample.");
  expect(await page.evaluate(() => [window.__play!.state.persistent, window.__play!.state.read().log.length])).toEqual([false, 1]);
});
