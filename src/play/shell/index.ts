import { mountPage } from "./mount";
import { openSession } from "./session";

let stop: (() => void) | null = null;
let first = true;

// Runs after the first load and after each page change.
document.addEventListener("astro:page-load", () => {
  stop?.();
  stop = mountPage(openSession());
  if (!first) {
    const heading = document.querySelector<HTMLElement>("h1");
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
  }
  first = false;
});
document.addEventListener("astro:before-swap", () => { stop?.(); stop = null; });
