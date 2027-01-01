// Finishes each job with the keyboard alone, reading only what is inside the world.
// The driver knows nothing about a particular world: it follows buttons and number keys.
import { expect, test, type Page } from "@playwright/test";
import { manifest, playRoutes, SAMPLE } from "./site";

interface Goal { name: string; route: string; label: string; reply: string }

const goals: Goal[] = manifest.jobs.map((job) => ({
  name: `job ${job.id}`, route: `/play/${job.world}/?job=${job.id}`,
  label: job.calls[0].label, reply: job.calls[0].reply,
}));
// Keeps the driver honest while there are no jobs yet.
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
