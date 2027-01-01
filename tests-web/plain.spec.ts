// With JavaScript off, every play page still says what it holds.
import { expect, test } from "@playwright/test";
import { manifest, playRoutes, routes, SAMPLE } from "./site";

test.use({ javaScriptEnabled: false });
const squash = (text: string) => text.replace(/\s+/g, " ").trim();
const doorPages = routes.filter((route) => route.startsWith("/doors/"));

for (const route of [...playRoutes.filter((r) => r !== SAMPLE), ...doorPages]) {
  test(`${route} has one heading and links`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.locator("main a[href]").count()).toBeGreaterThan(0);
  });
}

for (const world of ["deck", "city"] as const) {
  test(`the ${world} page links to each of its doors`, async ({ page }) => {
    await page.goto(`/play/${world}/`);
    for (const door of manifest.doors.filter((d) => d.world === world)) {
      await expect(page.locator(`main a[href="${door.page}"]`).first()).toBeAttached();
    }
  });
}

const playable = [
  ...manifest.jobs.map((job) => ({
    name: `job ${job.id}`, route: `/play/${job.world}/`,
    text: [job.title, job.question, ...job.steps.flatMap((s) => [s.title, s.text]), ...job.calls.map((c) => c.label)],
    sources: job.steps.flatMap((s) => s.sources),
  })),
  ...manifest.machines.map((machine) => ({
    name: `machine ${machine.id}`, route: "/play/city/",
    text: [machine.title, machine.question, machine.text, ...machine.calls.map((c) => c.label)],
    sources: machine.sources,
  })),
];
for (const item of playable) {
  test(`${item.name} is readable as plain HTML on ${item.route}`, async ({ page }) => {
    await page.goto(item.route);
    const main = squash((await page.locator("main").textContent()) ?? "");
    for (const text of item.text) expect(main).toContain(squash(text));
    for (const source of item.sources) await expect(page.locator(`main a[href="${source.url}"]`).first()).toBeAttached();
  });
}
