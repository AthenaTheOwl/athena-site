// Each job needs an explicit path through its controls. The sample uses the engine dialogue.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { manifest, playRoutes, SAMPLE } from "./site";

interface Goal { name: string; route: string; label: string; reply: string }

const goals: Goal[] = manifest.jobs.filter((job) => job.id !== "buildout").map((job) => ({
  name: `job ${job.id}`, route: `/play/${job.world}/?job=${job.id}`,
  label: job.calls[0].label, reply: job.calls[0].reply,
}));
// Exercise the sample independently of the deck.
if (playRoutes.includes(SAMPLE)) goals.push({ name: "the sample question", route: SAMPLE, label: "Yes, it is", reply: "Right. It is a sample." });

async function finish(page: Page, goal: Goal): Promise<string> {
  const host = page.locator("[data-play-world]");
  const dialog = host.getByRole("dialog");
  const used = new Set<string>();
  const trail: string[] = [];
  for (let turn = 0; turn < 60; turn += 1) {
    if ((await host.textContent())?.includes(goal.reply)) return "done";
    if (await dialog.isVisible()) {
      const answers = (await dialog.locator("button").allTextContents()).map((t) => t.trim());
      // Number keys choose. With one way forward, or a how-sure question, the first will do.
      const pick = String(Math.max(0, answers.indexOf(goal.label)) + 1);
      trail.push(`${pick} in [${answers.join(" / ")}]`);
      await page.keyboard.press(pick);
      await page.waitForTimeout(150);
      continue;
    }
    const buttons = host.locator("button").filter({ visible: true });
    const names = (await buttons.allTextContents()).map((t) => t.trim());
    let next = names.indexOf(goal.label);
    if (next < 0) next = names.findIndex((name) => !used.has(name) && !/^ask /i.test(name));
    if (next < 0) { used.clear(); await page.waitForTimeout(300); continue; }
    used.add(names[next]);
    const target = buttons.nth(next);
    let focused = false;
    for (let i = 0; i < 60 && !focused; i += 1) {
      await page.keyboard.press("Tab");
      focused = await target.evaluate((node) => node === document.activeElement).catch(() => false);
    }
    if (!focused) return `Tab never reaches "${names[next]}"`;
    trail.push(`Enter on "${names[next]}"`);
    await page.keyboard.press("Enter");
    // Walking to a place takes a moment.
    await dialog.waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
  }
  return `never saw the reply. Steps taken: ${trail.slice(-12).join("; ")}`;
}

for (const goal of goals) {
  test(`${goal.name} can be finished with the keyboard alone`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto(goal.route);
    await expect(page.locator("[data-play-world]")).toHaveAttribute("data-ready", "true");
    expect(await finish(page, goal)).toBe("done");
  });
}

// Move through the actual tab order. Direct focus() would skip inaccessible controls.
async function reach(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate(node => node === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reaches ${await target.textContent()}`);
}

test("job buildout can be finished with the keyboard alone and survives reload", async ({ page }) => {
  test.setTimeout(90_000);
  const job = manifest.jobs.find(job => job.id === "buildout")!;
  const choice = job.calls.find(call => call.id === "paper")!;
  const panel = page.locator(".deck-panel");
  const enter = async (target: Locator) => {
    await reach(page, target);
    await page.keyboard.press("Enter");
  };
  const use = (name: string) => enter(panel.getByRole("button", { name, exact: true }));
  const heading = (name: string) => expect(panel.getByRole("heading", { name, level: 2, exact: true })).toBeVisible({ timeout: 15_000 });

  await page.goto("/play/deck/?job=buildout");
  await heading(job.steps[0].title);
  await reach(page, panel.getByRole("slider"));
  await page.keyboard.press("ArrowRight");
  await expect(panel.getByRole("slider")).toHaveValue("7100");
  await use("Commit this plan");
  await expect(panel).toContainText("2,267 MW");
  await use("Log this reading");

  await heading(job.steps[1].title);
  await use("TSMC");
  await expect(panel).toContainText("Without TSMC");
  await use("Log this reading");

  await heading(job.steps[2].title);
  for (let i = 1; i <= 5; i++) {
    await expect(panel).toContainText(`Headline ${i} of 5`);
    await use("Run it");
    await use(i < 5 ? "Next headline" : "See the week's count");
  }
  await expect(panel).toContainText("You got 2 of 5.");
  await use("Log this reading");

  await heading(job.title);
  await use(choice.label);
  await heading("How sure are you?");
  await use("Fairly sure");
  await expect(panel).toContainText(choice.reply);
  await enter(panel.getByRole("link", { name: "Open the case file at door 22" }));
  await expect(page).toHaveURL(/\/doors\/22\/#case-buildout-paper$/);
  await expect(page.locator(":target")).toContainText(choice.reply);
  await page.reload();
  await expect(page.locator(":target")).toContainText(choice.reply);

  // Reloading a classic door restores its plain layout. Re-enter play to read the saved book.
  await page.goto("/play/");
  await expect(page.locator("#play-hud")).toBeVisible();
  await page.keyboard.press("b");
  const entry = page.locator('.book-call[data-subject="job:buildout"] .book-entry');
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText(choice.label);
  await expect(entry).toContainText("Fairly sure, 2 of 3");
  await expect(entry).toContainText(choice.reply);
  await page.reload();
  await expect(entry).toContainText(choice.label);
  await expect(entry).toContainText("Fairly sure, 2 of 3");
  await page.keyboard.press("l");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The sky");
  await page.reload();
  for (const step of job.steps) {
    await expect(page.locator(`.star[data-door="${step.door}"]`)).toHaveAttribute("data-state", "lit");
  }
});
