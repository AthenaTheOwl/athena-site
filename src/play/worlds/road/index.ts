import type { DoorId, LayerSpec, Stage, WorldModule } from "../../contracts";
import { visits } from "../../book/record";
import { createStage } from "../../engine";
import { h } from "../../sky/dom";
import { readSky } from "../../sky/model";
import { count, plainName } from "../../sky/names";
import { doorLayer, drawVisitor, ferryLayer, loadImage, signLayer, starLayer } from "./draw";
import { drawOwl } from "./owl";
import { groundAt, regionOf, WIDTH, type Region } from "./regions";
import { buildRoutes, nearestDark } from "./routes";
import arch from "./art/arch.webp";
import ferry from "./art/ferry.webp";
import dusk from "./art/dusk.webp";
import gardenHills from "./art/hills-garden.webp";
import emberHills from "./art/hills-ember.webp";
import orchardHills from "./art/hills-orchard.webp";
import violetHills from "./art/hills-violet.webp";
import riverHills from "./art/hills-river.webp";
import gardenLand from "./art/land-garden.webp";
import emberLand from "./art/land-ember.webp";
import orchardLand from "./art/land-orchard.webp";
import violetLand from "./art/land-violet.webp";
import riverLand from "./art/land-river.webp";

const ART: Record<Region, { hills: string; land: string }> = {
  garden: { hills: gardenHills.src, land: gardenLand.src },
  ember: { hills: emberHills.src, land: emberLand.src },
  orchard: { hills: orchardHills.src, land: orchardLand.src },
  violet: { hills: violetHills.src, land: violetLand.src },
  river: { hills: riverHills.src, land: riverLand.src },
};
/** The gate knows the way to the others, so the road starts there. */
const FIRST: DoorId = "11";
const DOOR_X = 1250, SIGN_X = 2250, ENTER_X = 260;

const world: WorldModule = {
  id: "road",
  mount(host, ctx) {
    const { manifest, state } = ctx;
    const routes = buildRoutes(manifest);
    const doors = new Map(manifest.doors.map((door) => [door.id, door]));
    const lit = () => new Set(visits(state.read().log).keys());
    const nameOf = (id: DoorId) => plainName(doors.get(id)?.name ?? "");
    const caption = h("div", { class: "road-caption" });
    const scene = h("div", { class: "road-scene" });
    host.replaceChildren(caption, scene);
    let stage: Stage | null = null;
    const load = (src: string) => loadImage(src, () => stage?.invalidate(), ctx.signal);
    const skyFerry = ctx.mode === "quick" ? null : ferryLayer(load(ferry.src));
    let gate: HTMLImageElement | undefined;
    let sky = readSky(manifest, state.read().log);
    let seen: ReadonlySet<DoorId> = lit();

    const describe = (here: DoorId) => {
      const place = manifest.scenes.find((each) => each.id === `road-${here}`);
      const known = seen.has(here);
      caption.replaceChildren(
        h("h2", {}, place?.title ?? nameOf(here)),
        h("p", {}, place?.text ?? ""),
        h("p", { class: "road-state" }, `Door ${here}, ${nameOf(here)}. `, known ? "You have been inside." : "Correct outline, no interior yet.",
          ` ${seen.size} of ${doors.size} doors lit.`));
    };

    const hint = (here: DoorId) => {
      if (!seen.has(here)) return `You have not opened this one. Door ${here} is ${nameOf(here)}.`;
      const next = nearestDark(routes, here, seen);
      if (!next) return "Every door is lit. The count has nowhere left to go.";
      return next.steps === 1
        ? `Door ${next.door} is dark and one road away. That is ${nameOf(next.door)}.`
        : `The nearest dark door is ${next.door}, ${count(next.steps, "road")} away. Start with the road to ${next.first}.`;
    };

    const arrive = (here: DoorId, from: DoorId | null) => {
      stage?.destroy();
      const art = ART[regionOf(here)], ways = routes.get(here) ?? [];
      state.setAt({ world: "road", spot: here });
      describe(here);
      if (ctx.mode === "quick") {
        const open = h("a", { href: doors.get(here)!.page }, `Open door ${here}, ${nameOf(here)}`);
        const paths = ways.map(({ to, recorded }) => h("button", {
          type: "button",
          onclick: () => {
            state.record("road", { k: "road.taken", from: here, to });
            ctx.sound.cue("step");
            arrive(to, here);
          },
        }, `${to} ${nameOf(to)}. ${recorded ? "Recorded link" : "Footpath"}, ${seen.has(to) ? "lit" : "dark"}.`));
        scene.replaceChildren(h("nav", { class: "road-quick", "aria-label": "Choose a road" },
          open, h("p", {}, hint(here)), ...paths));
        if (from) open.focus();
        return;
      }
      if (here === FIRST) gate ??= load(arch.src);
      const layers: LayerSpec[] = [
        { id: "dusk", depth: 0, images: [{ src: dusk.src, x: 0, y: 0, width: 2000, height: 900 }] },
        starLayer(() => sky, here),
        { id: "hills", depth: 0.35, images: [{ src: art.hills, x: 0, y: 400, width: 2240, height: 330 }] },
        ...(skyFerry ? [skyFerry] : []),
        { id: "land", depth: 1, images: [{ src: art.land, x: 0, y: 460, width: WIDTH, height: 440 }] },
        signLayer(SIGN_X, ways, () => seen),
        doorLayer(here, DOOR_X, () => seen.has(here), here === FIRST ? gate : undefined),
      ];
      const next = createStage(scene, {
        width: WIDTH,
        // Frame the whole gate on a portrait screen.
        start: from ? ENTER_X : DOOR_X - (matchMedia("(orientation: portrait) and (max-width: 48rem)").matches ? 32 : 310),
        speed: 420,
        groundAt,
        layers,
        drawWalker: drawVisitor,
        owl: {
          name: "the owl",
          draw: (g, at, view) => drawOwl(g, { x: at.x, y: at.y + 30, scale: 1.5, face: next.walker.facing, time: view.time, flying: true, speaking: at.speaking, still: view.motion === "reduced" }),
          hint: () => hint(here),
        },
        spots: [
          { id: "door", x: DOOR_X, label: `Open door ${here}, ${nameOf(here)}`, reach: 150, use: () => {
            // The shell records a door only when the page actually opens.
            // A real link, so the page changes the same way it does anywhere else.
            const link = h("a", { href: doors.get(here)?.page ?? "/", hidden: true });
            host.append(link);
            link.click();
            link.remove();
          } },
          { id: "sign", x: SIGN_X, label: "Choose a road", reach: 150, use: async () => {
            const { choice } = await next.ask({
              speaker: "The sign",
              text: `${count(ways.length, "road")} from here. Gold boards are links recorded between projects. Plain boards are footpaths.`,
              choices: ways.map(({ to, recorded }) => ({
                id: to,
                label: `${to} ${nameOf(to)}. ${recorded ? "Recorded link" : "Footpath"}, ${seen.has(to) ? "lit" : "dark"}${to === from ? ", the way you came" : ""}.`,
              })),
            });
            if (!choice || ctx.signal.aborted) return;
            state.record("road", { k: "road.taken", from: here, to: choice });
            ctx.sound.cue("step");
            arrive(choice, here);
          } },
        ],
      }, ctx);
      stage = next;
      if (!from) return;
      scene.classList.remove("road-enter");
      void scene.offsetWidth;
      if (ctx.motion === "full") scene.classList.add("road-enter");
      // On a phone the sign opens below the scene, so let focus bring the scene back into view.
      scene.querySelector<HTMLElement>(".stage-frame")?.focus();
      const place = manifest.scenes.find((each) => each.id === `road-${here}`);
      next.announce(`${place?.title ?? ""}. Door ${here}, ${nameOf(here)}.`);
      void next.goTo("door");
    };

    const unsubscribe = state.subscribe((save) => { sky = readSky(manifest, save.log); seen = lit(); stage?.invalidate(); });
    const at = state.read().at;
    arrive(at?.world === "road" && at.spot && doors.has(at.spot) ? at.spot : FIRST, null);

    return {
      pause: () => stage?.pause(),
      resume: () => stage?.resume(),
      destroy() { unsubscribe(); stage?.destroy(); host.replaceChildren(); },
    };
  },
};
export default world;
