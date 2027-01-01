import { chromium } from "@playwright/test";
const out=process.argv[2], base="http://localhost:4351"; const b=await chromium.launch(); const html=[];
for (const [w,h] of [[1440,900],[390,844]]) {
  const p=await b.newPage({viewport:{width:w,height:h}});
  p.on("console",m=>m.type()==="error"&&console.log(w,"console",m.text().slice(0,200))); p.on("pageerror",e=>console.log("pageerror",e.message));
  for (const [n,r] of [["home","/"],["start","/play/"],["case","/doors/17/#case-tmp-look"],["door17","/doors/17/"],["door03","/doors/03/"],["book","/play/book/"]]) {
    await p.goto("about:blank"); await p.goto(base+r,{waitUntil:"domcontentloaded"}); await p.waitForTimeout(1200);
    if(n==="home") await p.locator('a[href="/play/"]').scrollIntoViewIfNeeded();
    if(n==="book") await p.locator('#play-hud summary').click();
    if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) console.log("overflow",w,r);
    await p.screenshot({path:`${out}/l_${w}_${n}.png`});
    html.push(`<img src="l_${w}_${n}.png" style="height:420px">`);
  }
}
const s=await b.newPage({viewport:{width:2060,height:1290}}); const fs=await import("node:fs");
fs.writeFileSync(`${out}/l.html`,`<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:8px">${html.join("")}`);
await s.goto("file:///"+out+"/l.html"); await s.waitForTimeout(500); await s.screenshot({path:out+"/l.png"}); await b.close();
