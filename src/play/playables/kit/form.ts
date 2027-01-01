// The paper form every essay playable is drawn on. Nothing runs at import time.
import type { Confidence, Figures, PlayableContext, Running, SourceRef } from "../../contracts";
import { styles } from "./styles";

export type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, string | number | boolean | undefined>;

function fill<T extends Element>(node: T, attrs: Attrs, children: Child[]): T {
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    node.setAttribute(name, value === true ? "" : String(value));
  }
  for (const child of children) if (child !== null && child !== undefined && child !== false) node.append(child instanceof Node ? child : String(child));
  return node;
}
export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]) =>
  fill(document.createElement(tag), attrs, children);
export const s = (tag: string, attrs: Attrs = {}, ...children: Child[]): SVGElement =>
  fill(document.createElementNS("http://www.w3.org/2000/svg", tag), attrs, children);

export interface Option<T extends string = string> { id: T; label: string }
export interface CallSpec<T extends string> {
  legend: string;
  options: Option<T>[];
  commit: string;
  /** Also ask how sure the reader is. */
  sure?: boolean;
  done(id: T, confidence: Confidence | undefined): void;
}
/** One short question asked of several items at once. */
export interface SortSpec { items: { id: string; label: string; extra?: Node }[]; sides: Option[]; commit: string; done(answers: Record<string, string>): void }
/** For an answer given with a slider: asks only how sure the reader is. */
export interface SureSpec { commit: string; done(confidence: Confidence): void }
export interface RangeSpec { label: string; min: number; max: number; step: number; value: number; show(value: number): string; change(value: number): void }

export interface Form {
  readonly motion: PlayableContext["motion"];
  /** Aborts when the form restarts or closes. Use it for timers and listeners. */
  readonly signal: AbortSignal;
  /** Room for a drawing, in CSS pixels. A drawing this wide keeps its text at full size. */
  width(): number;
  /** Writes into one of the blank lines at the top. */
  fill(field: string, value: string): void;
  /** Adds a section below the last one and moves focus to its heading. */
  step(title: string, ...body: Child[]): HTMLElement;
  call<T extends string>(into: HTMLElement, spec: CallSpec<T>): void;
  sure(into: HTMLElement, spec: SureSpec): void;
  sort(into: HTMLElement, spec: SortSpec): void;
  range(into: HTMLElement, spec: RangeSpec): { value(): number; set(value: number): void; lock(): void };
  button(into: HTMLElement, label: string, click: () => void): HTMLButtonElement;
  cue: PlayableContext["sound"]["cue"];
  /** Records the result and offers another go. */
  finish(into: HTMLElement, figures: Figures): void;
}
export interface FormSpec { tag: string; title: string; note: string; fields: [name: string, value?: string][]; sources: SourceRef[]; begin(form: Form): void }

const sureness: [Confidence, string][] = [[1, "A hunch"], [2, "Fairly sure"], [3, "Certain"]];
export const sureLabel = (confidence: Confidence | undefined) =>
  sureness.find(([id]) => id === confidence)?.[1].toLowerCase() ?? "not stated";

export function openForm(host: HTMLElement, ctx: PlayableContext, spec: FormSpec): Running {
  const shell = h("div", { "data-form": "" });
  const shadow = shell.attachShadow({ mode: "open" });
  host.append(shell);
  let run = new AbortController();
  let serial = 0;

  const start = (restarted: boolean) => {
    run.abort();
    run = new AbortController();
    const { signal } = run;
    const blanks = new Map<string, HTMLElement>();
    const list = h("dl", { class: "fields" });
    for (const [name, value] of spec.fields) {
      const entry = h("dd", value === undefined ? { class: "blank" } : {}, value ?? h("span", { class: "quiet" }, "blank"));
      blanks.set(name, entry);
      list.append(h("div", {}, h("dt", {}, name), entry));
    }
    const title = h("h2", { tabindex: -1 }, spec.title);
    const paper = h("section", { class: "paper", "aria-label": spec.title },
      h("p", { class: "tag" }, spec.tag), title, h("p", { class: "note" }, spec.note), list);
    shadow.replaceChildren(h("style", {}, styles), paper);

    const question = (legend: string, items: { id: string; label: string }[], kind: "choices" | "sure") => {
      const name = `q${++serial}`;
      const set = h("fieldset", {}, h("legend", {}, legend), h("div", { class: kind }, ...items.map((item) =>
        h("label", {}, h("input", { type: "radio", name, value: item.id }), h("span", {}, item.label)))));
      set.addEventListener("change", () => ctx.sound.cue("choose"), { signal });
      return set;
    };
    const howSure = () => question("How sure are you?", sureness.map(([id, label]) => ({ id: String(id), label })), "sure");
    /** Waits until every question has an answer, then locks them all. */
    const commitTo = (into: HTMLElement, sets: HTMLFieldSetElement[], label: string, done: (answers: string[]) => void) => {
      const go = h("button", { type: "button", class: "commit" }, label);
      const missing = h("p", { class: "missing", role: "status" });
      into.append(...sets, go, missing);
      go.addEventListener("click", () => {
        const answers = sets.map((set) => set.querySelector<HTMLInputElement>("input:checked")?.value);
        const gap = answers.indexOf(undefined);
        if (gap >= 0) {
          missing.textContent = `Still blank: ${sets[gap]!.querySelector("legend")!.textContent}`;
          sets[gap]!.querySelector("input")!.focus();
          return;
        }
        for (const set of sets) set.disabled = true;
        go.remove(); missing.remove();
        ctx.sound.cue("call");
        done(answers as string[]);
      }, { signal });
    };

    const form: Form = {
      motion: ctx.motion,
      signal,
      cue: (name) => ctx.sound.cue(name),
      width() {
        const look = getComputedStyle(paper);
        return Math.max(220, Math.round(paper.clientWidth - parseFloat(look.paddingLeft) - parseFloat(look.paddingRight)) || 600);
      },
      fill(field, value) {
        const entry = blanks.get(field);
        if (!entry) throw new Error(`No field called ${field}`);
        entry.className = "written";
        entry.replaceChildren(value);
      },
      step(name, ...body) {
        const heading = h("h3", { tabindex: -1 }, name);
        const section = fill(h("section", { class: "step" }, heading), {}, body);
        const first = !paper.querySelector(".step");
        paper.append(section);
        if (!first) {
          heading.focus({ preventScroll: true });
          section.scrollIntoView({ block: "nearest", behavior: ctx.motion === "reduced" ? "auto" : "smooth" });
        }
        return section;
      },
      call(into, { legend, options, commit, sure, done }) {
        const choice = question(legend, options, "choices");
        const how = sure ? howSure() : null;
        commitTo(into, how ? [choice, how] : [choice], commit, ([id, certainty]) =>
          done(id as (typeof options)[number]["id"], certainty ? (Number(certainty) as Confidence) : undefined));
      },
      sure(into, { commit, done }) {
        commitTo(into, [howSure()], commit, ([certainty]) => done(Number(certainty) as Confidence));
      },
      sort(into, { items, sides, commit, done }) {
        const sets = items.map((item) => {
          const set = question(item.label, sides, "sure");
          if (item.extra) set.append(item.extra);
          return set;
        });
        commitTo(into, sets, commit, (answers) => done(Object.fromEntries(items.map((item, i) => [item.id, answers[i]!]))));
      },
      range(into, { label, min, max, step, value, show, change }) {
        const id = `r${++serial}`;
        const input = h("input", { type: "range", id, min, max, step, value });
        const output = h("output", { for: id });
        const relabel = () => {
          const text = show(input.valueAsNumber);
          output.textContent = text;
          input.setAttribute("aria-valuetext", text);
        };
        const sync = () => { relabel(); change(input.valueAsNumber); };
        into.append(h("div", { class: "range" }, h("label", { for: id }, label), output, input));
        input.addEventListener("input", sync, { signal });
        sync();
        return { value: () => input.valueAsNumber, set: (n) => { input.valueAsNumber = n; relabel(); }, lock: () => { input.disabled = true; } };
      },
      button(into, label, click) {
        const button = h("button", { type: "button", class: "commit" }, label);
        into.append(button);
        button.addEventListener("click", click, { signal });
        return button;
      },
      finish(into, figures) {
        into.append(h("div", { class: "source" }, h("p", {}, "Sources"), h("ul", {}, ...spec.sources.map((source) =>
          h("li", {}, h("a", { href: source.url }, source.label), `, ${source.date}`)))));
        ctx.emit({ k: "playable.done", figures });
        form.button(into, "Start again with a blank form", () => start(true)).className = "again";
      },
    };
    spec.begin(form);
    if (restarted) title.focus();
  };
  start(false);

  const destroy = () => { run.abort(); shell.remove(); };
  ctx.signal.addEventListener("abort", destroy, { once: true });
  return { pause() {}, resume() {}, destroy };
}
