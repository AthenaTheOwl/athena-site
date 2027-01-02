// SPDX-License-Identifier: MIT
import { openState } from "../state";
import { answerSeen as marker } from "./arrival";
import type { Forecast } from "../contracts";
import { makePort } from "./port";
import { cartridge, confidence, deals, fees, margin, other, outcomes, sign, signed, usd, type Deal } from "./case";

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
  let inspected: Deal;
  function result(id: Deal, replay=false) {
    const keep=id==="keep";
    text("[data-trial]",(replay ? "Comparison only · " : "")+deals[id].label);
    text("[data-profit]",usd(outcomes[id].profit));
    text("[data-sold]",keep ? "Profit on the extra 50" : "Fees on the 50 they refused");
    text("[data-cost]",keep ? "The buyer takes 350. Buying and holding each spare costs them $55, less than your $65 fee."
      : "The buyer takes 300. Your $20 fee costs them less than the $55 to buy and hold a spare.");
    inspected=id;
    text("[data-compare]",keep
      ? "Each sale leaves you $17 after production and storage. You earn $850, or $150 less than the $1,000 in fees."
      : "You collect $1,000. Shipping each spare would leave you $17 after costs. That’s $850 in all. You’re $150 ahead.");
    port.show("deck",id);
    port.mark("call");
    show("result");
  }
  click("[data-change]",() => {
    const full = inspected==="keep";
    text("[data-arrival]",full ? "50 parts too many." : "50 empty spaces.");
    text("[data-buyer]",full
      ? "You needed 300. You took 350. You saved $500 by buying spares for $2,750 instead of paying $3,250 in fees."
      : "You needed 300. That’s what arrived. At $65 you’d have taken all 350 to save $500 against a $3,250 penalty.");
    text("[data-pair]",full
      ? "Compared with the $20 deal you paid $1,750 more. The supplier lost $150 in profit. Together you spent $1,900 on parts nobody needed."
      : "Compared with the $65 deal you saved $1,750. The supplier earned $150 more. Together you avoided spending $1,900 on parts nobody needed.");
    port.show("city",inspected);
    port.mark("reveal");
    show("buyer");
  });
  let practice: Deal | undefined;
  const dial=one<HTMLInputElement>("#offer");
  function rerun() {
    const fee=dial.valueAsNumber;
    const trial=cartridge.flip(fee);
    const delta=trial.supplierGain;
    text("[data-fee]",usd(fee));
    dial.setAttribute("aria-valuetext",usd(fee)+" per refusal");
    const head=delta===0 ? "Both deals pay the same." : (delta>0 ? "Fees win" : "The full shipment wins")+" by "+usd(Math.abs(delta))+".";
    text("[data-answer]",head+" "+usd(trial.cut.profit)+" in fees against "+usd(trial.keep.profit)+" on spares. They tie at "+usd(margin)+".");
  }
  dial.oninput=rerun;
  function receipt(focus = true) {
    const id = current?.call ?? practice!;
    const report=cartridge.receipt(id,outcomes);
    text("[data-verdict]",report.message);
    text("[data-signed]",deals[id].label+(current ? " · "+confidence[current.confidence]+"% sure" : " · Unscored"));
    text("[data-note]",id==="keep" ? "The buyer paid $1,750 more. Together you lost $1,900 on 50 unwanted parts."
      : "The buyer saved $1,750. Together you kept $1,900 by leaving the last 50 unmade.");
    text("[data-owl]",id==="keep" ? "“I like a full tram, too. I did the sums twice.”" : "“I counted the empty spaces twice. We can leave them empty.”");
    one<HTMLAnchorElement>("[data-door]").href="/doors/17/#case-extra-50-"+id;
    text("[data-hook]",report.question);
    dial.valueAsNumber=fees.cut;
    rerun();
    port.show("road",id);
    port.mark("receipt");
    show("receipt",focus);
  }
  function save(level: Forecast) {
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
  const level=one<HTMLSelectElement>("[data-level]");
  const signButton=one<HTMLButtonElement>("[data-sign]");
  level.onchange=()=>{ signButton.disabled=level.value===""; };
  signButton.onclick=()=>{ if (level.value!=="") save(Number(level.value) as Forecast); };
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
  click("[data-options]",() => {
    one("[data-settings]").hidden=false;
    one("[data-preferences]").hidden=true;
    options.showModal();
  });
  click("[data-display]",()=>{
    one("[data-settings]").hidden=true;
    one("[data-preferences]").hidden=false;
    one("[data-motion]").focus();
  });
  function motion() {
    const limited=reduce.matches || state.read().prefs.mode==="reduced";
    one("[data-motion]").setAttribute("aria-pressed",String(limited));
    document.documentElement.dataset.playMode=limited ? "reduced" : state.read().prefs.mode;
    const quick=state.read().prefs.mode==="quick";
    one("[data-quick]").setAttribute("aria-pressed",String(quick));
    port.motion(limited || quick);
  }
  click("[data-motion]",() => {
    if (reduce.matches) {
      text("[data-status]","Your device asks for reduced motion. The scene will stay still.");
      return;
    }
    state.setPrefs({mode:state.read().prefs.mode==="reduced" ? "full" : "reduced"});
    motion();
  });
  click("[data-quick]",() => {
    state.setPrefs({mode:state.read().prefs.mode==="quick" ? "full" : "quick"});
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
