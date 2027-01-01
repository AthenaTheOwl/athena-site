import type { CueName, Figures, Motion } from "../../../contracts";

export interface StopContext {
  next: string;
  motion: Motion;
  /** Ends when the panel closes or the page changes. */
  signal: AbortSignal;
  cue(name: CueName): void;
  /** Reads a short result to screen readers. */
  announce(text: string): void;
  /** Share of the city's windows that stay lit, from 0 to 1. Returns false when there is no picture to see it in. */
  light(share: number): boolean;
  /** Logs the reading and moves the job on. */
  log(reading: Figures): void;
}
export interface Stop { mount(host: HTMLElement, ctx: StopContext): void }

type Child = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | EventListener | undefined>;

/** Builds an element. Names that start with "on" are listeners, the rest are attributes. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === "function") element.addEventListener(name.slice(2), value);
    else if (value === true) element.setAttribute(name, "");
    else if (value !== false && value !== undefined) element.setAttribute(name, String(value));
  }
  element.append(...children.filter((child): child is Node | string => !!child));
  return element;
}
export const button = (label: string, act: () => void, kind = ""): HTMLButtonElement =>
  h("button", { type: "button", class: `deck-button ${kind}`.trim(), onclick: act }, label);

/** The button that ends a stop. */
export const logButton = (next: string, act: () => void): HTMLElement =>
  h("div", { class: "deck-log" }, button("Log this reading", act, "main"), h("span", {}, "Next → " + next));

const SVG = "http://www.w3.org/2000/svg";
export function svg(tag: string, props: Record<string, string | number> = {}, ...children: Node[]): SVGElement {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(props)) element.setAttribute(name, String(value));
  element.append(...children);
  return element;
}
export const number = (value: number): string => value.toLocaleString("en-US");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2026-11" or "2026-11-24" as plain words. */
export function dateWords(iso: string, year = true): string {
  const [y, m, d] = iso.split("-");
  const month = MONTHS[Number(m) - 1]!;
  return `${month}${d ? ` ${Number(d)}` : ""}${year ? `${d ? "," : ""} ${y}` : ""}`;
}
