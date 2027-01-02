// SPDX-License-Identifier: MIT
import { expect, test } from "@playwright/test";
import { crew } from "../src/play/crew";
import { readFileSync } from "node:fs";
const portfolio: {name:string}[] = JSON.parse(readFileSync("src/data/portfolio.json","utf8"));

test("every public project has one crew job and every route fits the menu",async ({ page }) => {
  expect(crew.map(([id])=>id).sort()).toEqual(portfolio.map(p=>p.name).sort());
  await page.goto("/play/");
  await expect(page.locator(".arrivals > a")).toHaveCount(4);
  const over = await page.locator(".station").evaluateAll(nodes => nodes
    .filter(n=>n.querySelectorAll('a').length>4).map(n=>n.id));
  expect(over).toEqual([]);
  await page.locator('.arrivals [href="#subjects"]').click();
  const menu = page.locator("#subjects");
  await expect(menu).toBeVisible();
  await expect(menu.locator("a")).toHaveCount(4);
  for (const id of ["chips","grid","agents","mechanisms"]) {
    await menu.locator('[href="#'+id+'"]').click();
    await expect(page.locator("#"+id)).toBeVisible();
    await expect(page.locator(".station:visible")).toHaveCount(1);
    await page.locator("#"+id+' [href="#subjects"]').click();
  }
});

test("an unsigned visit can follow the map without scripts", async ({browser,baseURL})=>{
  const page=await browser.newPage({javaScriptEnabled:false,baseURL,viewport:{width:375,height:812}});
  try {
    await page.goto("/play/#crew");
    await page.locator('#crew [href="#shelf"]').click();
    await expect(page.locator("#shelf")).toBeVisible();
    await page.goto("/play/#cases");
    await page.locator('#cases [href="/play/extra-50/"]').click();
    await expect(page.locator("[data-screen=read]")).toContainText("$1,900");
  } finally { await page.close(); }
});
