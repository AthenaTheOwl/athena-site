import { navigate } from "astro:transitions/client";
import { keyIsTaken } from "../engine/keys";
import { onCaption } from "../audio";
import type { PlayMode, SoundBus } from "../contracts";
import type { Session } from "./session";

// Allow a second press to mute while the first request is still starting.
// The browser can start playback after unlock() has already returned locked.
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
const isOn = (session: Session) => session.sound.state === "running" ||
  (wanted && session.sound.state !== "suspended");
const toggle = (session: Session) => (isOn(session) ? turnSoundOff : turnSoundOn)(session);

/** Wires the bar once. It is the same element on every page of a session. */
export function startHud(session: Session, motionChanged: () => void): void {
  const bar = document.querySelector<HTMLElement>("#play-hud");
  if (!bar) return;
  const button = bar.querySelector<HTMLButtonElement>("[data-sound]")!;
  const form = bar.querySelector("form")!;
  const volume = form.elements.namedItem("volume") as HTMLInputElement;
  const captions = form.elements.namedItem("captions") as HTMLInputElement;
  const mode = form.elements.namedItem("mode") as HTMLSelectElement;
  const caption = bar.querySelector<HTMLElement>("#play-caption")!;
  let line = "";
  const buses: SoundBus[] = ["music", "effects", "voice"];
  const channels = buses.map((bus) => {
    const level = form.elements.namedItem(bus) as HTMLInputElement;
    const mute = form.elements.namedItem(bus + "-muted") as HTMLInputElement;
    const save = () => {
      const { buses } = session.state.read().prefs;
      session.state.setPrefs({ buses: { ...buses, [bus]: { volume: level.valueAsNumber, muted: mute.checked } } });
    };
    level.addEventListener("input", () => session.sound.setBusVolume(bus, level.valueAsNumber));
    level.addEventListener("change", save);
    mute.addEventListener("change", save);
    return { bus, level, mute };
  });

  const show = () => {
    const { prefs } = session.state.read();
    button.textContent = isOn(session) ? "Mute" : prefs.sound === "on" ? "Resume sound" : "Turn sound on";
    if (document.activeElement !== volume) volume.value = String(prefs.volume);
    captions.checked = prefs.captions;
    mode.value = prefs.mode;
    for (const radio of document.querySelectorAll<HTMLInputElement>(".play-mode input")) radio.checked = radio.value === prefs.mode;
    for (const { bus, level, mute } of channels) {
      if (document.activeElement !== level) level.value = String(prefs.buses[bus].volume);
      mute.checked = prefs.buses[bus].muted;
    }
    caption.textContent = prefs.captions ? line : "";
  };
  button.addEventListener("click", () => toggle(session));
  volume.addEventListener("input", () => session.sound.setVolume(volume.valueAsNumber));
  volume.addEventListener("change", () => session.state.setPrefs({ volume: volume.valueAsNumber }));
  captions.addEventListener("change", () => session.state.setPrefs({ captions: captions.checked }));
  mode.addEventListener("change", () => session.state.setPrefs({ mode: mode.value as PlayMode }));
  onCaption((next) => {
    line = next?.text ?? "";
    caption.textContent = session.state.read().prefs.captions ? line : "";
  });
  for (const event of ["pointerdown", "keydown", "wheel"]) {
    addEventListener(event, () => session.sound.activity(), { passive: true, capture: true });
  }
  bar.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      bar.querySelector("details")!.open = false;
      bar.querySelector("summary")!.focus();
      event.preventDefault();
    }
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  redraw = show;
  session.sound.onState(show);
  let previous = session.state.read().prefs;
  session.state.subscribe(({ prefs }) => {
    const last = previous;
    previous = prefs;
    if (last.volume !== prefs.volume) session.sound.setVolume(prefs.volume);
    for (const bus of buses) {
      const a = last.buses[bus], b = prefs.buses[bus];
      if (a.volume !== b.volume) session.sound.setBusVolume(bus, b.volume);
      if (a.muted !== b.muted) session.sound.setBusMuted(bus, b.muted);
    }
    if (last.sound !== prefs.sound && prefs.sound === "off") {
      wanted = false;
      session.sound.setMuted(true);
    }
    show();
    if (last.mode !== prefs.mode) motionChanged();
  });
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
