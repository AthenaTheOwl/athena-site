import { PLACE } from "../book/record";
import type { DoorId, PanelModule } from "../contracts";
import { perchOwl } from "../worlds/road/owl";
import { h, s } from "./dom";
import { nextStar, owlOnSky, readSky, type Shape, type Star } from "./model";
import { count, plainDate, plainName, plainText, STATUS } from "./names";

const ARROWS: Record<string, "left" | "right" | "up" | "down"> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
const SPARK = Array.from({ length: 8 }, (_, k) => {
  const a = k * Math.PI / 4 - Math.PI / 2, r = k % 2 ? 5.5 : 15;
  return `${(20 + Math.cos(a) * r).toFixed(1)},${(20 + Math.sin(a) * r).toFixed(1)}`;
}).join(" ");

const stateOf = (star: Star) => (star.lit ? "lit" : "dark");

const panel: PanelModule = {
  mount(host, ctx) {
    const ended = new AbortController();
    const { signal } = ended;
    const narrow = matchMedia("(max-width: 47.99rem)");
    const shape = (): Shape => (narrow.matches ? "tall" : "wide");
    let sky = readSky(ctx.manifest, ctx.state.read().log, shape());
    let selected: DoorId | null = null;
    let shown = new Set<DoorId>();

    const tally = h("p", { class: "sky-tally" });
    const lines = s("svg", { class: "sky-lines", "aria-hidden": "true", preserveAspectRatio: "none" });
    const field = h("div", { class: "sky-field", role: "group", "aria-label": "Stars. Arrow keys move between them." });
    const owl = perchOwl(ctx.motion);
    const words = h("p", { class: "sky-words", "aria-live": "polite" });
    const card = h("section", { class: "sky-card", "aria-label": "The star you picked" });
    const buttons = new Map<DoorId, HTMLButtonElement>();
    host.replaceChildren(h("div", { class: "sky" }, field, h("div", { class: "sky-side" }, tally, card)));

    const pick = (id: DoorId, focus: boolean) => {
      selected = id;
      if (focus) buttons.get(id)?.focus({ preventScroll: true });
      ctx.sound.cue("lit");
      paint();
      // On a phone the card sits below the sky, out of sight.
      if (narrow.matches && !focus) card.scrollIntoView({ block: "nearest", behavior: ctx.motion === "reduced" ? "auto" : "smooth" });
    };

    const showCard = () => {
      const star = sky.stars.find((each) => each.door.id === selected);
      if (!star) {
        const hint = owlOnSky(sky);
        words.textContent = hint.text;
        card.replaceChildren(h("div", { class: "sky-owl" }, owl.element, words),
          ...(hint.door ? [h("button", { type: "button", onclick: () => pick(hint.door!, true) }, `Show me door ${hint.door}`)] : []));
        return;
      }
      const { door, visit } = star;
      const linked = door.linked.map((id) => sky.stars.find((each) => each.door.id === id)!).filter(Boolean);
      card.replaceChildren(
        h("p", { class: "sky-number" }, `Door ${door.id}. ${STATUS[door.status] ?? door.status}.`),
        h("h2", {}, plainName(door.name)),
        h("p", {}, plainText(door.hook)),
        h("p", { class: "sky-state" }, visit
          ? `Lit ${plainDate(visit.t)}. You ${visit.how === "opened" ? "opened this door" : "stopped here"} ${PLACE[visit.world]}.`
          : "Dark. Correct outline, no interior yet."),
        h("p", {}, h("a", { class: "sky-open", href: door.page }, `Open door ${door.id}`)),
        linked.length
          ? h("div", {}, h("h3", {}, count(linked.length, "recorded link")),
            h("ul", { class: "sky-linked" }, ...linked.map((other) => h("li", {},
              h("button", { type: "button", "data-state": stateOf(other), onclick: () => pick(other.door.id, true) }, `${other.door.id} ${plainName(other.door.name)}, ${stateOf(other)}`)))))
          : h("p", {}, "No links are recorded for this door, so it has no lines."),
        h("button", { type: "button", onclick: () => { const last = selected; selected = null; paint(); if (last) buttons.get(last)?.focus({ preventScroll: true }); } }, "Ask the owl"),
      );
    };

    const paint = () => {
      tally.replaceChildren(h("strong", {}, `${sky.lit} of ${sky.stars.length}`), ` stars lit. `, h("strong", {}, `${sky.bright} of ${sky.lines.length}`), " lines bright.");
      const near = new Set(sky.stars.find((star) => star.door.id === selected)?.door.linked);
      lines.setAttribute("viewBox", `0 0 ${sky.width} ${sky.height}`);
      lines.replaceChildren(
        ...sky.road.map((d) => s("path", { d, class: "sky-road" })),
        ...sky.lines.map((line) => s("path", {
          d: line.path, class: "sky-line", "data-bright": line.bright, "data-picked": line.a === selected || line.b === selected, "data-pair": `${line.a}-${line.b}`,
        })),
      );
      const first = selected ?? sky.stars[0]?.door.id;
      let order = 0;
      for (const star of sky.stars) {
        const { id, name } = star.door;
        let button = buttons.get(id);
        if (!button) {
          button = h("button", { type: "button", class: "star", "data-door": id, onclick: () => pick(id, false) },
            s("svg", { viewBox: "0 0 40 40", "aria-hidden": "true" }, s("polygon", { points: SPARK })),
            h("span", { class: "star-number", "aria-hidden": "true" }, id),
            h("span", { class: "star-name", "aria-hidden": "true" }, plainName(name)));
          buttons.set(id, button);
          field.append(button);
        }
        button.style.left = `${star.x / sky.width * 100}%`;
        button.style.top = `${star.y / sky.height * 100}%`;
        button.dataset.state = stateOf(star);
        button.dataset.world = star.door.world;
        const across = star.x / sky.width, margin = narrow.matches ? 0.32 : 0.12;
        button.dataset.edge = across < margin ? "left" : across > 1 - margin ? "right" : "";
        button.toggleAttribute("data-near", near.has(id));
        button.setAttribute("aria-pressed", String(id === selected));
        button.setAttribute("aria-label", `Door ${id}, ${plainName(name)}, ${stateOf(star)}, ${star.door.linked.length ? count(star.door.linked.length, "link") : "no links"}`);
        button.tabIndex = id === first ? 0 : -1;
        // Stars lit since the last look arrive one after another.
        if (star.lit && !shown.has(id)) { button.style.setProperty("--wait", `${Math.min(order, 24) * 90}ms`); order += 1; }
      }
      shown = new Set(sky.stars.filter((star) => star.lit).map((star) => star.door.id));
      showCard();
    };

    field.style.setProperty("--ratio", "1600 / 660");
    field.append(lines);
    const refresh = () => {
      sky = readSky(ctx.manifest, ctx.state.read().log, shape());
      field.style.setProperty("--ratio", `${sky.width} / ${sky.height}`);
      paint();
    };
    refresh();

    field.addEventListener("keydown", (event) => {
      const from = (event.target as HTMLElement).closest<HTMLElement>("[data-door]")?.dataset.door;
      const way = ARROWS[event.key];
      if (!from || event.ctrlKey || event.metaKey || event.altKey) return;
      if (way) { event.preventDefault(); pick(nextStar(sky.stars, from, way), true); }
      if (event.key === "Escape" && selected) { event.preventDefault(); selected = null; paint(); }
    }, { signal });
    narrow.addEventListener("change", refresh, { signal });
    const unsubscribe = ctx.state.subscribe(refresh);

    return {
      pause: owl.pause,
      resume: owl.resume,
      destroy() { ended.abort(); unsubscribe(); owl.destroy(); host.replaceChildren(); },
    };
  },
};
export default panel;
