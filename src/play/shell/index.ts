import type { PlayEventBody, PlayMode, WorldId } from "../contracts";
import { adoptPages } from "./adopt";
import { startHud, turnSoundOff, turnSoundOn } from "./hud";
import { mountPage } from "./mount";
import { openSession, type Session } from "./session";

let stop: (() => void) | null = null;
let first = true;

function notePage(session: Session): void {
  const door = location.pathname.match(/^\/doors\/(\d\d)\/?$/)?.[1];
  const slug = location.pathname.match(/^\/essays\/([^/]+)\/?$/)?.[1];
  const event: PlayEventBody | null = door ? { k: "door.opened", door } : slug ? { k: "essay.opened", slug } : null;
  if (event && document.querySelector("article")) session.state.record("page", event);
}

function wireStart(session: Session): void {
  const record = document.querySelector("[data-record]");
  if (record) {
    const entry = session.state.read().log.find(e => e.k==="call.made" && e.subject==="machine:extra-50");
    if (entry?.k==="call.made") record.textContent = entry.call==="keep" ? "When would a full shipment pay?" : "How low could the fee go?";
  }
  const chooser = document.querySelector<HTMLFieldSetElement>(".play-mode");
  if (chooser) {
    chooser.hidden = false;
    const radios = [...chooser.querySelectorAll("input")];
    // Some browsers stop at the ends of a radio group. Keep both directions
    // available from every choice, leaving ordinary arrow movement native.
    chooser.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
      const back = event.key === "ArrowLeft" || event.key === "ArrowUp";
      const next = forward && event.target === radios.at(-1) ? radios[0]
        : back && event.target === radios[0] ? radios.at(-1) : null;
      if (!next) return;
      event.preventDefault();
      next.focus();
      next.click();
    });
    for (const radio of radios) {
      radio.checked = session.state.read().prefs.mode === radio.value;
      radio.addEventListener("change", () => {
        if (radio.checked) session.state.setPrefs({ mode: radio.value as PlayMode });
      });
    }
  }
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-enter]")) {
    link.addEventListener("click", (event) => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey) return;
      (link.dataset.enter === "sound" ? turnSoundOn : turnSoundOff)(session);
    });
  }
}

function begin(session: Session): void {
  stop?.();
  document.documentElement.dataset.playMode = session.state.read().prefs.mode;
  const world = document.querySelector<HTMLElement>("[data-play-world]")?.dataset.playWorld as WorldId | undefined;
  session.sound.setWorld(world ?? "page");
  session.sound.setIntensity(0);
  stop = mountPage(session);
}

// Runs after the first load and after each page change.
document.addEventListener("astro:page-load", () => {
  const session = openSession();
  if (first) startHud(session, () => begin(session));
  begin(session);
  wireStart(session);
  if (!first) {
    const heading = document.querySelector<HTMLElement>("h1");
    if (heading && !location.hash) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
  }
  first = false;
});
// Runs as soon as the new page is in place, so a quick visit still counts.
document.addEventListener("astro:after-swap", () => notePage(openSession()));
document.addEventListener("astro:before-swap", () => { stop?.(); stop = null; });
// A full navigation can cancel a pending module or manifest fetch before the router swaps.
addEventListener("pagehide", () => { stop?.(); stop = null; });
addEventListener("pageshow", (event) => { if (event.persisted) begin(openSession()); });
adoptPages();
