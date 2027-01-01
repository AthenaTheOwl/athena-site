// SPDX-License-Identifier: MIT
// The workbench: set the dials, run the machine, make a call, hear why. All words and controls are HTML.
import type { Confidence, MachineCopy, Running, WorldContext } from "../../contracts";
import { BAR, BEAT, sceneClock } from "../../clock";
import { caseSection } from "../../cases";
import { box, gear, INK, type G } from "./brass";
import { cityBeat, turning } from "./motion";
import { startValues, type Control, type Machine, type Values, type Verdict } from "./machines";

const SURE: [Confidence, string][] = [[1, "Not sure"], [2, "Fairly sure"], [3, "Sure"]];
const RUN_SECONDS = BAR, TELL_SECONDS = 2 * BEAT;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

export interface BenchOptions { machine: Machine; copy: MachineCopy; page: string; ctx: WorldContext; onCall(verdict: Verdict): string; onClose(): void }

export function openBench(host: HTMLElement, { machine, copy, page, ctx, onCall, onClose }: BenchOptions): Running {
  const ended = new AbortController(), { signal } = ended, reduced = ctx.mode !== "full";
  const clock = sceneClock(ctx.sound);
  const values: Values = startValues(machine);
  const root = make("section", "city-bench");
  root.setAttribute("aria-label", copy.title);
  const bar = make("div", "city-bar"), title = make("h2", "", copy.title), leave = make("button", "", "Back to the street");
  leave.type = "button"; leave.addEventListener("click", () => onClose());
  bar.append(title, leave);
  const canvas = make("canvas"); canvas.setAttribute("aria-hidden", "true");
  const desk = make("div", "city-desk"), dials = make("form", "city-dials"), act = make("div", "city-act"), lever = make("button", "city-lever", "Pull the lever");
  dials.addEventListener("submit", (e) => e.preventDefault());
  act.setAttribute("role", "group"); act.setAttribute("aria-label", "What to do");
  desk.append(dials, act); root.append(bar, canvas, desk); host.append(root);

  const g: G = canvas.getContext("2d")!;
  let phase: "set" | "run" | "call" | "told" = "set", run = 0, told = 0, time = 0, last = 0, request = 0, paused = false, w = 1, h = 1, dirty = true;

  const paint = () => {
    const ratio = canvas.width / w;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const wash = g.createLinearGradient(0, 0, 0, h); wash.addColorStop(0, "#0c3a40"); wash.addColorStop(1, "#1d6260");
    g.fillStyle = wash; g.fillRect(0, 0, w, h);
    g.save(); g.globalAlpha = 0.14;
    const beat = phase === "set" ? 0 : cityBeat(ctx.sound, time, reduced);
    gear(g, 40, 40, 110, 26, turning(beat, 26), INK.brass, INK.enamel, 6);
    gear(g, w - 60, h - 40, 140, 32, -turning(beat, 32), INK.brass, INK.enamel, 8);
    g.restore();
    g.save(); machine.draw(g, values, { w, h, beat, run, told }); g.restore();
    box(g, 1.5, 1.5, w - 3, h - 3, 6); g.strokeStyle = INK.brass; g.lineWidth = 3; g.stroke();
  };
  const resize = () => {
    w = Math.max(1, canvas.clientWidth); h = Math.max(1, canvas.clientHeight);
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); paint();
  };
  const tick = (now: number) => {
    request = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (!reduced && phase !== "set") { time = clock.seconds(); dirty = true; }
    if (phase === "run") { run = Math.min(1, run + dt / RUN_SECONDS); if (run === 1) ask(); }
    if (phase === "told" && told < 1) told = Math.min(1, told + dt / TELL_SECONDS);
    if (dirty) { dirty = false; paint(); }
  };

  type Option = [label: string, act: () => void, main?: boolean];
  const panel = (heading: string, paragraphs: string[], options: Option[], focus = true) => {
    const head = make("h3", "", heading); head.tabIndex = -1;
    const list = make("ol");
    for (const [label, go, main] of options) {
      const item = make("li"), b = make("button", main ? "city-lever" : "", label);
      b.type = "button"; b.addEventListener("click", go); item.append(b); list.append(item);
    }
    act.replaceChildren(head, ...paragraphs.map((p) => make("p", "", p)), list);
    dirty = true;
    if (focus) { head.focus({ preventScroll: true }); act.scrollIntoView({ block: "nearest" }); }
    return list;
  };
  const set = (focus = true) => { phase = "set"; run = told = time = 0; panel(copy.question, [copy.text], [], focus); lever.hidden = false; };
  const pull = () => {
    if (!Object.keys(values).every((k) => k !== "open" || values[k])) { panel("Nothing is open", ["Open at least one site, then pull the lever."], []); return; }
    lever.hidden = true;
    ctx.sound.cue("lever"); run = told = time = 0;
    if (reduced) { run = 1; ask(); return; }
    phase = "run"; panel("It is running", ["Watch the machine."], [["Skip to the end", () => { run = 1; ask(); }]]); canvas.scrollIntoView({ block: "nearest" });
  };
  const ask = () => {
    phase = "call";
    panel("What do you make of it?", [machine.reading(values), copy.question], copy.calls.map((c): Option => [c.label, () => { ctx.sound.cue("choose"); sure(c.id, c.label); }]));
  };
  const sure = (call: string, label: string) => panel(`You say: ${label}`, ["How sure are you?"], [...SURE.map(([n, text]): Option => [text, () => tell(call, label, n)]), ["Choose again", ask]]);
  const tell = (call: string, label: string, confidence: Confidence) => {
    phase = "told"; told = reduced ? 1 : 0;
    const verdict = machine.judge(values, call);
    ctx.state.record("city", { k: "call.made", subject: `machine:${machine.id}`, call, confidence, outcome: verdict.outcome, figures: machine.figures(values), doors: [copy.door] });
    ctx.sound.cue(verdict.outcome === "wrong" ? "error" : "call");
    const word = { right: "The machine agrees", partly: "Partly", wrong: "The machine disagrees" }[verdict.outcome];
    const list = panel(word, [`You said: ${label}. You were ${SURE[confidence - 1][1].toLowerCase()}.`, verdict.reply, onCall(verdict)], [["Set it again", () => set(), true], ["Back to the street", onClose]]);
    act.dataset.outcome = verdict.outcome;
    const more = make("ul", "city-sources"), door = make("a", "", `Open the case file, door ${copy.door}`), first = make("li");
    door.href = page + "#" + caseSection(copy.id, copy.calls.find((c) => c.id === call)!); first.append(door); more.append(first);
    for (const s of copy.sources) { const a = make("a", "", s.label); a.href = s.url; const item = make("li"); item.append(a, ` (${s.commit ? `${s.commit.slice(0, 7)}, ` : ""}${s.date})`); more.append(item); }
    list.before(more);
  };
  const changed = () => { dirty = true; delete act.dataset.outcome; if (phase !== "set") set(false); };

  const control = (c: Control) => {
    const field = make("fieldset", `city-${c.kind}`), legend = make("legend", "", c.label);
    field.append(legend);
    if (c.kind === "dial") {
      const face = make("span", "city-face"), input = make("input"), out = make("output");
      face.append(make("i")); face.setAttribute("aria-hidden", "true");
      Object.assign(input, { type: "range", min: String(c.min), max: String(c.max), step: String(c.step), value: String(c.start) });
      input.setAttribute("aria-label", c.label);
      const show = () => { const v = Number(input.value), text = c.show(v); values[c.id] = v; out.textContent = text; input.setAttribute("aria-valuetext", text); face.style.setProperty("--turn", `${-135 + (270 * (v - c.min)) / (c.max - c.min)}deg`); };
      const nudge = (by: number, name: string) => { const b = make("button", "city-nudge", by < 0 ? "\u2212" : "+"); b.type = "button"; b.setAttribute("aria-label", `${name}: ${c.label}`); b.addEventListener("click", () => { by < 0 ? input.stepDown() : input.stepUp(); show(); changed(); }); return b; };
      input.addEventListener("input", () => { show(); changed(); });
      const row = make("div", "city-row"); row.append(nudge(-1, "Less"), input, nudge(1, "More"));
      field.append(face, out, row); show();
      return field;
    }
    const row = make("div", "city-row");
    const count = c.kind === "sites" ? c.count : c.options.length;
    const buttons = Array.from({ length: count }, (_, i) => { const b = make("button", "", c.kind === "sites" ? String(i + 1) : c.options[i]); b.type = "button"; if (c.kind === "sites") b.setAttribute("aria-label", `Site ${i + 1}`); return b; });
    const show = () => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(c.kind === "sites" ? !!(values[c.id] & (1 << i)) : values[c.id] === i)));
    buttons.forEach((b, i) => b.addEventListener("click", () => { values[c.id] = c.kind === "sites" ? values[c.id] ^ (1 << i) : i; ctx.sound.cue("step"); show(); changed(); }));
    row.append(...buttons); field.append(row); show();
    return field;
  };
  lever.type = "button"; lever.addEventListener("click", () => pull());
  dials.append(...machine.controls.map(control), lever);

  root.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (/^[1-9]$/.test(e.key)) { const b = act.querySelectorAll<HTMLButtonElement>("ol button")[Number(e.key) - 1]; if (b) { e.preventDefault(); e.stopPropagation(); b.click(); } else if (phase === "set" && e.key === "1") { e.preventDefault(); e.stopPropagation(); pull(); } }
  }, { signal });
  const sizes = new ResizeObserver(resize); sizes.observe(canvas);
  const start = () => { clock.resume(); last = performance.now(); request = requestAnimationFrame(tick); };
  resize(); set(); start(); root.scrollIntoView({ block: "start" });
  return {
    pause() { if (!paused) { clock.pause(); paused = true; cancelAnimationFrame(request); } },
    resume() { if (paused && !signal.aborted) { paused = false; start(); } },
    destroy() { if (signal.aborted) return; ended.abort(); cancelAnimationFrame(request); sizes.disconnect(); canvas.width = canvas.height = 0; root.remove(); },
  };
}
