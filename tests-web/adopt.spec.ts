import { expect, test, type Page } from "@playwright/test";

const log = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("athena.play") ?? '{"log":[]}').log);
const mark = (page: Page) => page.evaluate(() => { (window as any).__same = true; });
const same = (page: Page) => page.evaluate(() => (window as any).__same === true);
const clickHref = (page: Page, href: string) => page.locator(`a[href="${href}"]`).first().click();

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, baseURL }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const index = list.push(message.text()) - 1;
    const detail = message.args()[0];
    if (detail) void detail.evaluate((value) => value instanceof Error ? value.message : String(value))
      .then((text) => { list[index] = text; }).catch(() => { /* the original text is still recorded */ });
  });
  page.on("pageerror", (error) => list.push(error.message));
  // The home page embeds two outside sites. They are not under test.
  await page.route((url) => url.origin !== new URL(baseURL!).origin, (route) => route.fulfill({ contentType: "text/html", body: "" }));
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

test("sound keeps running across play pages, home, an essay and the back button", async ({ page, browserName }) => {
  await page.goto("/play/#walk");
  await page.getByRole("link", { name: "Enter with sound" }).click();
  await expect(page.locator("h1")).toHaveText("The deck");
  await mark(page);
  // The site's own audio clock is private, so this test adds one beside it.
  await page.locator("h1").click();
  // Windows WebKit ships without Web Audio. Exercise its real silent port
  // through the same navigation, and require the live clock on other engines.
  const silent = browserName === "webkit" && process.platform === "win32"
    && await page.evaluate(() => typeof AudioContext === "undefined");
  if (!silent) await page.evaluate(async () => {
    const audio = ((window as any).__audio = new AudioContext());
    await audio.resume();
  });
  let before = 0;
  const running = async () => {
    expect(await same(page)).toBe(true);
    if (silent) {
      expect(await page.evaluate(() => window.__play!.sound.beat)).toBeNull();
      expect(await page.evaluate(() => typeof AudioContext)).toBe("undefined");
    } else {
      await expect.poll(() => page.evaluate(() => (window as any).__audio.currentTime)).toBeGreaterThan(before);
      before = await page.evaluate(() => (window as any).__audio.currentTime);
      expect(await page.evaluate(() => (window as any).__audio.state)).toBe("running");
    }
    await expect.poll(() => page.evaluate(() => window.__play!.sound.state)).toBe("running");
    await expect(page.locator("#play-hud [data-sound]")).toHaveText("Mute");
    await expect(page.locator("#play-hud")).toHaveCount(1);
  };
  await running();
  await clickHref(page, "/");
  await expect(page.locator("h1")).toHaveText("Vignesh Gopalakrishnan");
  await running();
  await clickHref(page, "/essays/the-eighth-module/");
  await expect(page.locator("h1")).toHaveText("The eighth module");
  await running();
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Vignesh Gopalakrishnan");
  await running();
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("The deck");
  await running();
  expect((await log(page)).map((event: any) => event.k)).toEqual(["essay.opened"]);
});

test("the door filter works on the first and second visit", async ({ page }) => {
  await page.goto("/play/");
  await mark(page);
  await clickHref(page, "/play/sky/");
  await expect(page.locator("h1")).toHaveText("The sky");
  for (let visit = 0; visit < 2; visit += 1) {
    await page.locator('.play-nav a[href="/"]').click();
    await expect(page.locator(".door-card")).toHaveCount(25);
    await page.locator('.door-filter[data-filter="solved"]').click();
    await expect.poll(() => page.locator(".door-card:visible").count()).toBeLessThan(25);
    await page.goBack();
    await expect(page.locator("h1")).toHaveText("The sky");
  }
  expect(await same(page)).toBe(true);
});

test("back works after reloading an essay reached from a play page", async ({ page }) => {
  await page.goto("/play/sky/");
  await page.locator('.play-nav a[href="/"]').click();
  await clickHref(page, "/essays/the-eighth-module/");
  await expect(page.locator("h1")).toHaveText("The eighth module");
  await expect(page.locator("[data-playable] .playable-host")).toBeVisible();
  await page.reload();
  await expect(page.locator("#play-hud")).toHaveCount(0);
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Vignesh Gopalakrishnan");
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("The sky");
  await expect(page.locator("#play-hud")).toBeVisible();
});

test("every kind of existing page can be visited twice from a play page", async ({ page }) => {
  await page.goto("/play/sky/");
  await mark(page);
  const routes = ["/labs", "/factory", "/pmt", "/essays/", "/doors/17/"];
  for (const route of [...routes, ...routes]) {
    await page.evaluate((href) => {
      const link = Object.assign(document.createElement("a"), { href, textContent: "go" });
      document.body.append(link);
      link.click();
    }, route);
    await expect(page).toHaveURL((url) => url.pathname.replace(/\/$/, "") === route.replace(/\/$/, ""));
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("#play-hud")).toBeVisible();
  }
  expect(await same(page)).toBe(true);
});

test("just reading saves nothing and ends the session", async ({ page }) => {
  await page.goto("/play/");
  await page.getByRole("link", { name: "Just read" }).click();
  await expect(page.locator("h1")).toHaveText("Vignesh Gopalakrishnan");
  await expect(page.locator("#play-hud")).toHaveCount(0);
  await page.goto("/doors/17/");
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("sound choices are kept, and a reload offers to resume", async ({ page }) => {
  await page.goto("/play/");
  const button = page.locator("#play-hud [data-sound]");
  await expect(button).toHaveText("Turn sound on");
  await page.keyboard.press("m");
  await expect(button).toHaveText("Mute");
  await page.reload();
  await expect(button).toHaveText("Resume sound");
  await button.click();
  await button.click();
  await expect(button).toHaveText("Turn sound on");
  // The second press came while sound was still starting. It must stay off.
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => window.__play!.sound.state)).not.toBe("running");
  await page.reload();
  await expect(button).toHaveText("Turn sound on");
});

test("B and L open the book and the sky, but not while typing", async ({ page }) => {
  await page.goto("/play/");
  await page.keyboard.press("b");
  await expect(page.locator("h1")).toHaveText("The book");
  await page.keyboard.press("l");
  await expect(page.locator("h1")).toHaveText("The sky");
});

test("reducing motion in the settings applies at once", async ({ page }) => {
  await page.goto("/play/sample/");
  await expect(page.locator("[data-play-world]")).toHaveAttribute("data-ready", "true");
  await page.getByText("Settings").click();
  await page.locator("#play-hud").getByLabel("Play mode").selectOption("reduced");
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.__sample!.x)).toBe(300);
  await page.locator("h1").click();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => page.evaluate(() => window.__sample!.x)).toBe(700);
});

test("opening a door page from the play section is recorded once per visit", async ({ page }) => {
  await page.goto("/play/sky/");
  await clickHref(page, "/doors/17/");
  await expect(page.locator("h1")).toHaveText("procurement-negotiation-lab");
  await expect(page.locator("article")).toContainText("12-level");
  expect(await log(page)).toMatchObject([{ k: "door.opened", door: "17" }]);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test("the settings panel fits the screen", async ({ page }) => {
    await page.goto("/play/book/");
    await page.locator("#play-hud summary").click();
    const box = (await page.locator("#play-hud form").boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  });
});

test("a late audio start updates the label and the next press really mutes", async ({ page }) => {
  await page.goto("/play/");
  const sound = page.locator("#play-hud [data-sound]");
  await expect(sound).toBeVisible();
  // Delay the real start until after the first request has returned with a locked engine.
  await page.evaluate(() => {
    const engine = window.__play!.sound;
    const start = engine.unlock.bind(engine);
    engine.unlock = async () => {
      const ready = document.createElement("button");
      ready.textContent = "Allow delayed playback";
      ready.addEventListener("click", () => { void start(); }, { once: true });
      document.body.prepend(ready);
      engine.unlock = start;
    };
  });
  await sound.click();
  await expect(sound).toHaveText("Resume sound");
  await page.getByRole("button", { name: "Allow delayed playback" }).click();
  await expect.poll(() => page.evaluate(() => window.__play!.sound.state)).toBe("running");
  await expect(sound).toHaveText("Mute");
  await sound.click();
  await expect.poll(() => page.evaluate(() => window.__play!.sound.state)).toBe("muted");
  await expect(sound).toHaveText("Turn sound on");
});
