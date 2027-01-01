import { chromium } from "@playwright/test";
const [,, base, out, ...routes] = process.argv;
const b = await chromium.launch();
for (const [w,h] of [[1440,900],[390,844]]) {
  const p = await b.newPage({ viewport:{width:w,height:h} });
  p.on("console", m => m.type()==="error" && console.log("console", m.text())); p.on("pageerror", e=>console.log("pageerror", e.message));
  for (const r of routes) {
    await p.goto(base+r); await p.waitForTimeout(700);
    if (r.includes("sample")) { await p.getByRole("button",{name:"Make a call"}).click(); await p.getByRole("dialog").waitFor(); await p.waitForTimeout(600); }
    await p.screenshot({ path:`${out}/${w}${r.replaceAll("/","_")}.png` });
    const wide = await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth); if (wide) console.log("overflows", w, r);
  }
}
await b.close();
