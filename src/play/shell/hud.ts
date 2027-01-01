import { navigate } from "astro:transitions/client";
import { keyIsTaken } from "../engine/keys";
import type { Session } from "./session";

/** Call inside a click or key press, because a browser only allows sound from one. */
export function turnSoundOn(session: Session): void {
  void session.sound.unlock();
  session.sound.setMuted(false);
  session.state.setPrefs({ sound: "on" });
}
export function turnSoundOff(session: Session): void {
  session.sound.setMuted(true);
  session.state.setPrefs({ sound: "off" });
}
const toggle = (session: Session) => (session.sound.state === "running" ? turnSoundOff : turnSoundOn)(session);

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
    const { state } = session.sound;
    button.textContent = state === "running" ? "Mute" : state === "locked" && prefs.sound === "on" ? "Resume sound" : "Turn sound on";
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
