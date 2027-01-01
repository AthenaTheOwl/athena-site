import type { TransitionBeforePreparationEvent } from "astro:transitions/client";

// The router does a full page load when the next page does not use it, which would stop the sound.
// This loader fetches such a page itself and marks it as ready, so the router swaps it in.
// The marker name belongs to Astro. tests-web/adopt.spec.ts fails if an update changes it.
const MARKER = "astro-view-transitions-enabled";
const PERSIST = "data-astro-transition-persist";

export function prepare(page: Document): void {
  page.querySelectorAll("noscript").forEach((element) => element.remove());
  if (page.querySelector(`[name="${MARKER}"]`)) return;
  const meta = page.createElement("meta");
  meta.name = MARKER;
  meta.content = "true";
  page.head.append(meta);
  page.querySelectorAll("script:not([type='application/json']):not([type='application/ld+json'])")
    .forEach((script) => script.setAttribute("data-astro-rerun", ""));
  const bar = page.createElement("div");
  bar.setAttribute(PERSIST, "play-hud");
  page.body.append(bar);
}

function preloadStyles(page: Document): Promise<unknown> {
  const waits: Promise<unknown>[] = [];
  for (const sheet of page.querySelectorAll<HTMLLinkElement>("head link[rel=stylesheet]")) {
    const href = sheet.getAttribute("href");
    if (!href || document.querySelector(`link[rel=stylesheet][href="${CSS.escape(href)}"]`)) continue;
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "style";
    link.href = href;
    waits.push(new Promise((done) => { link.onload = link.onerror = done; }));
    document.head.append(link);
  }
  return Promise.all(waits);
}

export function adoptPages(): void {
  document.addEventListener("astro:before-preparation", (raw) => {
    const event = raw as TransitionBeforePreparationEvent;
    if (event.formData) return;
    event.loader = async () => {
      try {
        const response = await fetch(event.to, { signal: event.signal });
        const type = response.headers.get("content-type") ?? "";
        const landed = new URL(response.url || event.to.href);
        // Cancelling makes the router load the page in the ordinary way.
        if (!type.startsWith("text/html") || landed.origin !== event.to.origin) return event.preventDefault();
        if (response.redirected) {
          landed.hash = event.to.hash;
          event.to = landed;
        }
        const page = new DOMParser().parseFromString(await response.text(), "text/html");
        prepare(page);
        if (document.documentElement.dataset.playMode) page.documentElement.dataset.playMode = document.documentElement.dataset.playMode;
        await preloadStyles(page);
        event.newDocument = page;
      } catch {
        if (!event.signal.aborted) event.preventDefault();
      }
    };
  });
}
