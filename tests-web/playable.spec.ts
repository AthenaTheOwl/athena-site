import { expect, test } from "@playwright/test";

test("a playable replaces its plain text, and one that cannot load does not", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.route("**/play/sample/", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace("<h1>", '<div data-playable="missing"><p data-playable-fallback>This text stays.</p></div><h1>');
    await route.fulfill({ response, body });
  });
  await page.goto("/play/sample/");
  await page.getByRole("button", { name: "Finish the sample" }).click();
  await expect(page.getByText("Plain text in place of the sample.")).toBeHidden();
  await expect(page.getByText("This text stays.")).toBeVisible();
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("athena.play")!).log);
  expect(log).toMatchObject([{ k: "playable.done", id: "sample" }]);
  expect(errors).toEqual(['No playable named "missing"']);
});
