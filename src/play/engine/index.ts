// SPDX-License-Identifier: MIT
import type { CreateStage, LayerSpec, Spot, Stage, View, Walker } from "../contracts";
import { sceneClock } from "../clock";
import { cameraFor, ease, fit, HEIGHT, travelSeconds } from "./camera";
import { Dialogue } from "./dialogue";
import { keyIsTaken } from "./keys";
import { QualityMeter } from "./quality";
import "./stage.css";

const LEFT = new Set(["ArrowLeft", "a", "A"]);
const RIGHT = new Set(["ArrowRight", "d", "D"]);

function button(label: string, act: () => void): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.addEventListener("click", act);
  return element;
}

export const createStage: CreateStage = (host, scene, ctx) => {
  const reduced = ctx.motion === "reduced";
  const ended = new AbortController();
  const { signal } = ended;

  const root = document.createElement("div");
  root.className = "stage";
  const frame = document.createElement("div");
  frame.className = "stage-frame";
  frame.tabIndex = 0;
  frame.setAttribute("role", "group");
  frame.setAttribute("aria-label", "Scene. Left and right arrows move, Enter uses what is near you.");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const prompt = document.createElement("p");
  prompt.className = "stage-prompt";
  prompt.setAttribute("aria-hidden", "true");
  prompt.hidden = true;
  frame.append(canvas, prompt);
  const dialogue = new Dialogue();
  const live = document.createElement("p");
  live.className = "stage-live";
  live.setAttribute("aria-live", "polite");
  const places = document.createElement("div");
  places.className = "stage-places";
  places.setAttribute("role", "group");
  places.setAttribute("aria-label", "Places here");
  root.append(frame, dialogue.element, places, live);
  host.append(root);

  const g = canvas.getContext("2d")!;
  const meter = new QualityMeter(devicePixelRatio);
  const spots = [...scene.spots].sort((a, b) => a.x - b.x);
  const walker: Walker & { y: number } = { x: scene.start, y: scene.groundAt(scene.start), facing: 1, moving: false };
  const owl = { x: scene.start - 80, y: walker.y - 190, speaking: false };
  const held = new Set<string>();
  let walk: { x: number; started: number; done: () => void } | null = null;
  let near: Spot | null = null;
  let using = false;
  let box = { width: 1, height: 1 };
  let view = fit(1, 1);
  let camera = 0;
  const clock = sceneClock(ctx.sound);
  let time = 0;
  let last = 0;
  let request = 0;
  let paused = false;
  // A reduced scene paints only on a change. Even repeated identical draw calls
  // can shift a pixel when the browser changes canvas backends.
  const invalidate = (): void => {
    if (reduced && !request && !paused && !signal.aborted) request = requestAnimationFrame(tick);
  };

  const endWalk = () => { const done = walk?.done; walk = null; done?.(); };

  const resize = () => {
    box = { width: frame.clientWidth, height: frame.clientHeight };
    view = fit(box.width, box.height);
    invalidate();
    const ratio = Math.min(devicePixelRatio, meter.quality.scale);
    canvas.width = Math.max(1, Math.round(box.width * ratio));
    canvas.height = Math.max(1, Math.round(box.height * ratio));
    camera = cameraFor(walker.x, view.width, scene.width);
  };

  const images = new Map<string, HTMLImageElement>();
  const imageFor = (src: string) => {
    let image = images.get(src);
    if (!image) {
      image = new Image();
      image.decoding = "async";
      image.addEventListener("load", invalidate, { once: true, signal });
      image.src = src;
      images.set(src, image);
    }
    return image;
  };
  const drawLayer = (layer: LayerSpec, base: View) => {
    if (layer.effect && !(meter.quality.effects && !reduced)) return;
    const x = reduced && layer.depth < 1 ? 0 : camera * layer.depth;
    g.save();
    g.translate(-x, 0);
    for (const strip of layer.images ?? []) {
      if (strip.x + strip.width < x || strip.x > x + view.width) continue;
      const image = imageFor(strip.src);
      if (image.complete && image.naturalWidth) g.drawImage(image, strip.x, strip.y, strip.width, strip.height);
    }
    layer.draw?.(g, { ...base, x });
    g.restore();
  };

  const draw = () => {
    const ratio = canvas.width / Math.max(1, box.width);
    const base: View = { x: camera, width: view.width, height: HEIGHT, time, motion: ctx.motion, quality: meter.quality };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(ratio * view.scale, 0, 0, ratio * view.scale, ratio * view.left, ratio * view.top);
    g.save();
    g.beginPath();
    g.rect(0, 0, view.width, HEIGHT);
    g.clip();
    for (const layer of scene.layers) if (layer.depth <= 1) drawLayer(layer, base);
    g.save();
    g.translate(-camera, 0);
    scene.drawWalker(g, walker, base);
    scene.owl?.draw(g, owl, base);
    g.restore();
    for (const layer of scene.layers) if (layer.depth > 1) drawLayer(layer, base);
    g.restore();
  };

  const findNear = () => {
    let found: Spot | null = null;
    for (const spot of spots) {
      const distance = Math.abs(spot.x - walker.x);
      if (distance <= (spot.reach ?? 90) && (!found || distance < Math.abs(found.x - walker.x))) found = spot;
    }
    if (found !== near) {
      near = found;
      prompt.textContent = found ? `Enter: ${found.label}` : "";
    }
    prompt.hidden = !near || dialogue.open;
  };

  const step = (animationDt: number, travelDt: number) => {
    const way = dialogue.open ? 0 : ([...held].some((k) => RIGHT.has(k)) ? 1 : 0) - ([...held].some((k) => LEFT.has(k)) ? 1 : 0);
    // Held keys must not skip over a stop after a long frame.
    const dt = way || !walk ? animationDt : travelDt;
    const before = walker.x;
    const reach = (scene.speed ?? 320) * dt;
    if (way) {
      endWalk();
      walker.x += way * reach;
    } else if (walk) {
      const gap = walk.x - walker.x;
      walker.x = Math.abs(gap) <= reach ? walk.x : walker.x + Math.sign(gap) * reach;
    }
    walker.x = Math.min(scene.width, Math.max(0, walker.x));
    walker.y = scene.groundAt(walker.x);
    walker.moving = walker.x !== before;
    if (walker.moving) walker.facing = walker.x > before ? 1 : -1;
    if (walk && walker.x === walk.x) endWalk();
    const aim = cameraFor(walker.x, view.width, scene.width);
    camera = reduced ? aim : ease(camera, aim, dt);
    const owlX = walker.x - 80 * walker.facing;
    owl.x = reduced ? owlX : ease(owl.x, owlX, dt, 3);
    owl.y = reduced ? walker.y - 190 : ease(owl.y, walker.y - 190, dt, 3);
  };

  const tick = (now: number): void => {
    request = reduced ? 0 : requestAnimationFrame(tick);
    const ms = now - last;
    if (meter.quality.fps === 30 && ms < 30) return;
    const travelDt = walk ? travelSeconds(now, last, walk.started) : 0;
    last = now;
    const dt = Math.min(Math.max(0, ms) / 1000, 0.1);
    if (!reduced) time = clock.seconds();
    step(dt, travelDt);
    scene.update?.(dt, { x: camera, width: view.width, height: HEIGHT, time, motion: ctx.motion, quality: meter.quality });
    findNear();
    draw();
    // In a still scene a quality change would redraw the picture without input.
    const change = reduced ? null : meter.push(ms);
    if (change === "lower") resize();
    if (change === "failed") offerText();
  };

  const offerText = () => {
    const note = document.createElement("p");
    note.className = "stage-slow";
    note.append("This scene is running slowly here. ", button("Go to the text version", () => {
      const text = document.querySelector<HTMLElement>("[data-play-text]") ?? (host.nextElementSibling as HTMLElement | null);
      if (text) { text.tabIndex = -1; text.focus(); }
    }));
    frame.after(note);
  };

  const jump = (x: number) => {
    invalidate();
    walker.facing = x < walker.x ? -1 : 1;
    walker.x = Math.min(scene.width, Math.max(0, x));
    walker.y = scene.groundAt(walker.x);
  };
  const walkTo = (x: number): Promise<void> => {
    endWalk();
    if (reduced) { jump(x); return Promise.resolve(); }
    return new Promise((done) => { walk = { started: performance.now(), x: Math.min(scene.width, Math.max(0, x)), done }; });
  };
  const use = async (spot: Spot) => {
    if (using || signal.aborted) return;
    using = true;
    ctx.sound.cue("open");
    try {
      await spot.use();
    } catch (error) {
      console.error(error);
      stage.announce("That did not work.");
    } finally {
      using = false;
    }
  };
  const visit = async (spot: Spot) => {
    await walkTo(spot.x);
    if (walker.x === spot.x) await use(spot);
  };
  const askOwl = async () => {
    if (!scene.owl) return;
    ctx.sound.cue("owl");
    owl.speaking = true;
    invalidate();
    await stage.ask({ speaker: scene.owl.name, text: scene.owl.hint() });
    owl.speaking = false;
    invalidate();
  };

  for (const spot of spots) places.append(button(spot.label, () => void visit(spot)));
  if (scene.owl) places.append(button(`Ask ${scene.owl.name}`, () => void askOwl()));

  addEventListener("keydown", (event) => {
    if (paused || keyIsTaken(event)) return;
    const onControl = !!(event.target as HTMLElement).closest?.("button, a, summary");
    if (dialogue.open) {
      if (event.key === "Escape") { event.preventDefault(); dialogue.close(); }
      else if (/^[1-9]$/.test(event.key)) { event.preventDefault(); dialogue.pick(Number(event.key)); }
      return;
    }
    if (LEFT.has(event.key) || RIGHT.has(event.key)) {
      event.preventDefault();
      if (!reduced) { held.add(event.key); return; }
      if (event.repeat) return;
      const next = RIGHT.has(event.key)
        ? spots.find((spot) => spot.x > walker.x)
        : spots.findLast((spot) => spot.x < walker.x);
      if (next) { jump(next.x); stage.announce(next.label); }
    } else if (event.key === "Enter" && !onControl && !event.repeat && near) {
      event.preventDefault();
      void use(near);
    } else if ((event.key === "o" || event.key === "O") && !event.repeat) {
      event.preventDefault();
      void askOwl();
    }
  }, { signal });
  // A release must always register, even when focus has moved to a field.
  addEventListener("keyup", (event) => {
    held.delete(event.key);
    held.delete(event.key.toLowerCase());
    held.delete(event.key.toUpperCase());
  }, { signal });
  addEventListener("blur", () => held.clear(), { signal });
  frame.addEventListener("click", (event) => {
    if (paused || dialogue.open) return;
    const area = frame.getBoundingClientRect();
    const x = camera + (event.clientX - area.left - view.left) / view.scale;
    const spot = spots.find((candidate) => Math.abs(candidate.x - x) <= 70);
    if (spot) void visit(spot);
    else void walkTo(x);
  }, { signal });

  const start = () => {
    clock.resume();
    last = performance.now();
    if (reduced) invalidate();
    else request = requestAnimationFrame(tick);
  };
  const stage: Stage = {
    walker,
    invalidate,
    get quality() { return meter.quality; },
    async ask(spec) {
      held.clear();
      endWalk();
      invalidate();
      try { return await dialogue.ask(spec, signal); } finally { invalidate(); }
    },
    async goTo(id) {
      const spot = spots.find((candidate) => candidate.id === id);
      if (!spot) throw new Error(`No spot "${id}" in this scene`);
      await walkTo(spot.x);
    },
    announce(text) {
      live.textContent = "";
      setTimeout(() => { live.textContent = text; }, 50);
    },
    pause() {
      if (paused) return;
      clock.pause();
      paused = true;
      held.clear();
      cancelAnimationFrame(request);
      request = 0;
    },
    resume() {
      if (!paused || signal.aborted) return;
      paused = false;
      start();
    },
    destroy() {
      if (signal.aborted) return;
      ended.abort();
      cancelAnimationFrame(request);
      sizes.disconnect();
      dialogue.close();
      endWalk();
      images.clear();
      canvas.width = canvas.height = 0;
      root.remove();
    },
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(frame);
  resize();
  ctx.signal.addEventListener("abort", () => stage.destroy(), { signal });
  start();
  if (ctx.signal.aborted) stage.destroy();
  return stage;
};
