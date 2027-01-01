// Every route loads with no console error, no uncaught error and no missing file.
import { expect, test } from "@playwright/test";
import { settle } from "./settle";
import { routes } from "./site";

for (const route of routes) {
  test(`${route} loads cleanly`, async ({ page, baseURL }) => {
    const problems: string[] = [];
    const outside: string[] = [];
    const ours = (url: string) => url.startsWith(baseURL!) || url.startsWith("data:") || url.startsWith("blob:");
    page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("request", (request) => { if (!ours(request.url())) outside.push(request.url()); });
    page.on("response", (response) => {
      if (ours(response.url()) && response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
    });
    await page.goto(route);
    // A module that fails to load never reports ready.
    await settle(page);
    expect(problems).toEqual([]);
    if (route.startsWith("/play/")) expect(outside, "play pages make no outside requests").toEqual([]);
  });
}
