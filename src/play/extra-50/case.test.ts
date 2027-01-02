// SPDX-License-Identifier: MIT
import { expect, test } from "vitest";
import { createStore, SAVE_NAME } from "../state/store";
import { readBook } from "../book/model";
import { cartridge, compare, margin, outcomes, signed, sign, subject } from "./case";

test("the buyer's $55 cutoff and the supplier's $17 margin answer different questions", () => {
  expect(compare(55)).toBeNull();
  expect(compare(54)?.quantity).toBe(300);
  expect(compare(56)?.quantity).toBe(350);
  expect(outcomes.keep).toMatchObject({fee:65,quantity:350,fees:0,profit:850,total:6850});
  expect(outcomes.cut).toMatchObject({fee:20,quantity:300,fees:1000,profit:1000,total:7000});
  expect(outcomes).toMatchObject({supplierGain:150,buyerGain:1750,saved:1900});
  expect(cartridge.flip(17).supplierGain).toBe(0);
  expect(cartridge.flip(16).supplierGain).toBe(-50);
  expect(cartridge.flip(18).supplierGain).toBe(50);
  expect(() => cartridge.flip(55)).toThrow();
  expect(() => cartridge.flip(NaN)).toThrow();
  expect(margin).toBe(17);
  expect(compare(margin)?.total).toBe(outcomes.keep.total);
  expect(compare(16)!.total).toBeLessThan(outcomes.keep.total);
  expect(compare(18)!.total).toBeGreaterThan(outcomes.keep.total);
});

test("a stale second tab cannot replace the first prediction or discard another call", () => {
  const map=new Map<string,string>();
  const box={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);},removeItem:(k:string)=>{map.delete(k);}};
  const a=createStore(box), b=createStore(box);
  a.record("page",{k:"door.opened",door:"17"});
  const answer=sign(a,"cut",2);
  expect(sign(b,"keep",3)).toEqual(answer);
  const restored=createStore(box);
  expect(restored.read().log).toHaveLength(2);
  expect(signed(restored.read())).toMatchObject({subject,confidence:2,call:"cut",figures:{certaintyPercent:80}});
  const ledger=readBook({jobs:[],machines:[],doors:[],essays:[],playables:[]},restored.read());
  expect(ledger.calls).toHaveLength(1);
  expect(ledger.calls[0].href).toBe("/play/extra-50/");
  expect(ledger.calls[0].entries[0].reply).toContain("$1,000");
  restored.erase();
  expect(map.has(SAVE_NAME)).toBe(false);
  expect(signed(restored.read())).toBeUndefined();
});

test("storage failures still give the visitor a complete receipt in memory", () => {
  const state=createStore(null);
  expect(sign(state,"keep",1).figures.profitOnLast50).toBe(850);
  expect(state.persistent).toBe(false);
  expect(sign(state,"cut",2).call).toBe("keep");
  expect(state.read().log).toHaveLength(1);
});

test("even odds survive 501 events and the dial never changes the signed deal", () => {
  const state=createStore(null);
  const first=sign(state,"keep",0);
  for(let i=0;i<=40;i++) {
    const trial=cartridge.flip(i);
    expect(trial.supplierGain+trial.buyerGain).toBe(trial.saved);
    expect(trial.saved).toBe(1900);
    expect(cartridge.receipt("keep",trial).correct).toBe(i<17);
  }
  for(let i=0;i<501;i++) state.record("page",{k:"door.opened",door:"17"});
  expect(sign(state,"cut",3)).toEqual(first);
  expect(signed(state.read())).toMatchObject({call:"keep",confidence:0,figures:{correct:0,certaintyPercent:50}});
});
