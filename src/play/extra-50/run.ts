// SPDX-License-Identifier: MIT
import { openState } from "../state";
import type { Confidence } from "../contracts";
import { makePort } from "./port";
import { confidence, deals, difference, other, outcomes, sign, signed, usd, type Deal } from "./case";

export function startShift() {
  const root = document.getElementById("shift")!;
  const one = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const text = (sel: string, value: string) => { one(sel).textContent = value; };
  const click = (sel: string, fn: () => void) => {
    root.querySelectorAll<HTMLElement>(sel).forEach(node => node.addEventListener("click",fn));
  };
  const state = openState();
  const port = makePort(root);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const options = one<HTMLDialogElement>("dialog");
  let pending: Deal | undefined;
  let current = signed(state.read());
  let screen = "";
  let sound = false;
  let busy = false;
  // Reading the solution opts this visit out of the scored route.
  let exposed = false;
  const marker = "athena.extra50.read";
  try { exposed = sessionStorage.getItem(marker) === "1"; } catch { /* private browsing */ }
  function show(name: string, focus = true) {
    screen = name;
    root.dataset.screenName = name;
    for (const panel of root.querySelectorAll<HTMLElement>("[data-screen]")) {
      panel.hidden = panel.dataset.screen !== name;
    }
    if (focus) {
      one('[data-screen]:not([hidden]) h2').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
    text("#notice", state.persistent || name==="read" ? "" : "Storage is blocked. This call will last only until you leave this page.");
  }
  function offer(focus = true) {
    pending=undefined;
    port.show("deck");
    show("offer",focus);
  }
  function read(focus = true) {
    exposed=true;
    try { sessionStorage.setItem(marker,"1"); } catch { /* the view still works */ }
    const back=one("[data-return]");
    back.hidden=false;
    back.textContent=current ? "Your receipt" : "Try it unscored";
    port.show("road");
    show("read",focus);
  }
  function result(id: Deal, replay=false) {
    const keep=id==="keep";
    text("[data-trial]",(replay ? "Comparison only · " : "")+deals[id].label);
    text("[data-profit]",usd(outcomes[id].profit));
    text("[data-sold]",keep ? "Profit on the extra 50" : "Fees on the 50 they refused");
    text("[data-cost]",keep ? "The buyer takes 350. Buying and holding each spare costs them $55, less than your $65 fee."
      : "The buyer takes 300. Your $20 fee costs them less than the $55 to buy and hold a spare.");
    text("[data-compare]",keep ? "You earn 50 × $17 on the spares. The smaller order would have paid you $1,000 in fees."
      : "You collect 50 × $20 in fees. Selling those parts instead would have earned you $850.");
    port.show("city",id);
    show("result");
  }
  let practice: Deal | undefined;
  function receipt(focus = true) {
    const id = current?.call ?? practice!;
    const d=deals[id];
    text("[data-verdict]",usd(difference)+(id==="cut" ? " ahead." : " behind."));
    text("[data-signed]",d.label+(current ? " · "+confidence[current.confidence]+"% sure" : " · Unscored"));
    text("[data-note]",(current ? (state.persistent ? "First call saved. " : "First call. ") : "Practice only. ")+
      "You earn the same $6,000 on the first 300 parts either way.");
    one<HTMLAnchorElement>("[data-door]").href="/doors/17/#case-extra-50-"+id;
    one<HTMLDetailsElement>("details").open=false;
    text("[data-hook]",d.hook);
    text("[data-answer]",d.answer);
    port.show("road",id);
    show("receipt",focus);
  }
  function save(level: Confidence) {
    if (busy || !pending || screen!=="confidence") return;
    busy=true;
    const commit=() => {
      try {
        if (!pending || screen!=="confidence") return;
        const entered=pending;
        current=sign(state,entered,level);
        pending=undefined;
        if (current.call===entered) result(current.call);
        else receipt();
      } finally { busy=false; }
    };
    if (navigator.locks) void navigator.locks.request("athena.extra50",commit).catch(() => {
      if (busy) commit();
    });
    else commit();
  }
  for (const btn of root.querySelectorAll<HTMLElement>("[data-deal]")) {
    btn.onclick=() => {
      const id=btn.dataset.deal as Deal;
      if (current) { receipt(); return; }
      if (exposed) { practice=id; result(id,true); return; }
      pending=id;
      text("[data-choice]",deals[id].label);
      show("confidence");
    };
  }
  for (const btn of root.querySelectorAll<HTMLElement>("[data-level]")) {
    btn.onclick=() => save(Number(btn.dataset.level) as Confidence);
  }
  click("[data-back]",() => offer());
  click("[data-receipt]",() => receipt());
  click("[data-alternate]",() => result(other(current?.call ?? practice!),true));
  click("[data-read]",() => read());
  click("[data-return]",() => {
    if (current) receipt();
    else {
      one(".ask").textContent="Try either deal. You’ve read the answer, so this run is unscored.";
      offer();
    }
  });
  click("[data-options]",() => options.showModal());
  function motion() {
    const limited=reduce.matches || state.read().prefs.mode==="reduced";
    one("[data-motion]").setAttribute("aria-pressed",String(limited));
    document.documentElement.dataset.playMode=limited ? "reduced" : state.read().prefs.mode;
    port.motion(limited);
  }
  click("[data-motion]",() => {
    if (reduce.matches) {
      text("[data-status]","Your device asks for reduced motion. The scene will stay still.");
      return;
    }
    state.setPrefs({mode:state.read().prefs.mode==="reduced" ? "full" : "reduced"});
    motion();
  });
  click("[data-sound]",() => {
    sound=!sound;
    const button=one("[data-sound]");
    button.setAttribute("aria-pressed",String(sound));
    text("[data-status]","");
    const prefs=state.read().prefs;
    const bus=prefs.buses.music;
    port.sound(sound,prefs.volume*(bus.muted ? 0 : bus.volume),() => {
      sound=false;
      button.setAttribute("aria-pressed","false");
      text("[data-status]","The recording is unavailable. All results are visible.");
    });
    if (sound && (bus.muted || !bus.volume || !prefs.volume)) text("[data-status]","Music is muted in your site settings.");
  });
  function refresh() {
    const found=signed(state.read());
    if (found?.t!==current?.t || found?.call!==current?.call) {
      current=found;
      if (screen!=="read") {
        if (current) receipt(false);
        else offer(false);
      }
    }
    motion();
  }
  state.subscribe(() => { if (!busy) refresh(); });
  reduce.addEventListener("change",motion);
  window.addEventListener("pageshow",e => { if (e.persisted) location.reload(); });
  motion();
  if (location.hash==="#read") read(false);
  else if (current) receipt(false);
  else if (exposed) read(false);
  else offer(false);
}
