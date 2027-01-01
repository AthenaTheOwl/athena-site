import { navigate } from "astro:transitions/client";
import { keyIsTaken } from "../engine/keys";
import type { Session } from "./session";

// What the visitor last asked for. Sound takes a moment to start, and a second press in that
// moment must mute it, so the button follows the request and not the engine.
let wanted = false;
let redraw = () => {};

/** Call inside a click or key press, because a browser only allows sound from one. */
export function turnSoundOn(session: Session): void {
  wanted = true;
  const started = session.sound.unlock();
  session.sound.setMuted(false);
  session.state.setPrefs({ sound: "on" });
  void started.catch(() => {}).then(() => {
    if (session.sound.state !== "locked") return;
    wanted = false;
    redraw();
  });
}
export function turnSoundOff(session: Session): void {
  wanted = false;
  session.sound.setMuted(true);
  session.state.setPrefs({ sound: "off" });
}
const isOn = (session: Session) => wanted && session.sound.state !== "suspended";
const toggle = (session: Session) => (isOn(session) ? turnSoundOff : turnSoundOn)(session);

/** Wires the bar once. It is the same element on every page of a session. */
export function startHud(session: Session, motionChanged: () => void): void {
  const bar = document.querySelector<HTMLElement>("#play-hud");
  if (!bar) return;
  const button = bar.querySelector<HTMLButtonElement>("[data-sound]")!;
  const form = bar.querySelector("form")!;
  const volume = form.elements.namedItem("volume") as HTMLInputElement;
  const captions = form.elements.namedItem("captions") as HTMLInputElement;
  const reduced = form.elements.namedItem("reduced") as HTMLInputElement;

  const show = () => {
    const { prefs } = session.state.read();
    button.textContent = isOn(session) ? "Mute" : prefs.sound === "on" ? "Resume sound" : "Turn sound on";
    if (document.activeElement !== volume) volume.value = String(prefs.volume);
    captions.checked = prefs.captions;
    reduced.checked = session.motion() === "reduced";
    // The system setting wins, so the box cannot undo it.
    reduced.disabled = matchMedia("(prefers-reduced-motion: reduce)").matches;
  };
  button.addEventListener("click", () => toggle(session));
  volume.addEventListener("input", () => session.sound.setVolume(volume.valueAsNumber));
  volume.addEventListener("change", () => session.state.setPrefs({ volume: volume.valueAsNumber }));
  captions.addEventListener("change", () => session.state.setPrefs({ captions: captions.checked }));
  reduced.addEventListener("change", () => {
    session.state.setPrefs({ motion: reduced.checked ? "reduced" : "auto" });
    motionChanged();
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  redraw = show;
  session.sound.onState(show);
  session.state.subscribe(show);
  show();
  bar.hidden = false;

  addEventListener("keydown", (event) => {
    if (event.repeat || keyIsTaken(event)) return;
    const key = event.key.toLowerCase();
    if (key === "m") toggle(session);
    else if (key === "b") void navigate("/play/book/");
    else if (key === "l") void navigate("/play/sky/");
  });
}
