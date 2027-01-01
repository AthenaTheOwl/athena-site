// With JavaScript off, every play page still says what it holds.
import { expect, test } from "@playwright/test";
import { manifest, playRoutes, routes, SAMPLE } from "./site";
import { sources } from "../src/play/extra-50/case";

test.use({ javaScriptEnabled: false });
const squash = (text: string) => text.replace(/\s+/g, " ").trim();
const doorPages = routes.filter((route) => route.startsWith("/doors/"));

test("every door in the manifest was built", () => {
  expect(manifest.doors).toHaveLength(25);
  expect(doorPages).toEqual(manifest.doors.map(door => door.page).sort());
});

for (const route of [...playRoutes.filter((r) => r !== SAMPLE), ...doorPages]) {
  test(`${route} has one heading and links`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.locator("main a[href]").count()).toBeGreaterThan(0);
    expect(await page.locator("main").innerText()).not.toContain("\u2014");
    const index = manifest.doors.findIndex(door => door.page === route);
    if (index < 0) return;
    const door = manifest.doors[index];
    const article = page.locator("article.door");
    await expect(article.getByRole("heading", { level: 1 })).toHaveText(door.name);
    await expect(article.locator(".hook")).toHaveText(door.hook);
    const expected = [
      door.repo, door.live, manifest.doors[index - 1]?.page, manifest.doors[index + 1]?.page,
      ...(door.id === "17" ? ["/play/extra-50/", ...sources.map(s => s.url)] : []),
      ...manifest.doors.filter(other => door.linked.includes(other.id)).map(other => other.page),
      ...manifest.essays.filter(essay => essay.doors.includes(door.id)).map(essay => `/essays/${essay.slug}/`),
      ...manifest.jobs.filter(job => job.caseDoor === door.id).flatMap(job => job.steps.flatMap(step => step.sources.map(source => source.url))),
      ...manifest.machines.filter(machine => machine.door === door.id).flatMap(machine => machine.sources.map(source => source.url)),
      ...manifest.playables.filter(item => item.id === door.playable).flatMap(item => item.sources.map(source => source.url)),
    ].filter(Boolean);
    const actual = await article.locator("a[href]").evaluateAll(links => links.map(link => link.getAttribute("href")));
    // A link may occur twice when the next door is also related.
    const links = (values: (string | null | undefined)[]) => [...new Set(values)].sort();
    expect(links(actual.filter(href => href !== door.page + "#"))).toEqual(links(expected));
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
