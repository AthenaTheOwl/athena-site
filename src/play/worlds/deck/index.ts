import type { Running, Stage, WorldModule } from "../../contracts";
import { createStage } from "../../engine";
import { openedDoors } from "./progress";
import { Runner } from "./runner";
import { createScene, placesFor } from "./scene";
import { button, h } from "./stops/stop";

const world: WorldModule = {
  id: "deck",
  mount(host, ctx): Running {
    const live = h("p", { class: "deck-live", "aria-live": "polite" });
    const say = (text: string) => { live.textContent = ""; setTimeout(() => { live.textContent = text; }, 50); };
    let stage: Stage | null = null;
    let travelling = false;

    const runner = new Runner({
      manifest: ctx.manifest, state: ctx.state, sound: ctx.sound, motion: ctx.motion, signal: ctx.signal,
      announce: say,
      light(share) { scene.light(share); stage?.invalidate(); return !!stage; },
      changed: () => refresh(),
      async travel(place) {
        const spot = places.find((p) => p.id === place);
        if (!stage || !spot) return true;
        travelling = true;
        await stage.goTo(place);
        travelling = false;
        if (ctx.signal.aborted) return false;
        const arrived = !stage || Math.abs(stage.walker.x - spot.x) < 2;
        if (arrived) ctx.state.setAt({ world: "deck", spot: place });
        return arrived;
      },
    });
    const places = placesFor(runner.jobs, ctx.manifest);
    const scene = createScene(places, ctx.manifest);

    const room = h("div", { class: "deck-room" });
    const sceneHost = h("div", { class: "deck-scene" });
    const toggle = button("Work without the picture", () => (stage ? closeScene() : openScene()), "quiet");
    const root = h("div", { class: "deck" }, runner.path, room, h("div", { class: "deck-tools" }, toggle), live);
    room.append(sceneHost, runner.element);
    host.append(root);

    const refresh = () => {
      const { log } = ctx.state.read();
      const job = runner.job, now = job && runner.progress(job);
      const target = job && now && !now.call ? now.readings.findIndex((r) => r === null) : -1;
      scene.show({
        lit: openedDoors(log),
        done: new Set(job && now ? job.steps.filter((_, i) => now.readings[i]).map((step) => step.door) : []),
        target: job && target >= 0 ? job.steps[target]!.door : null,
        outcome: now?.call?.outcome ?? null,
      });
      stage?.invalidate();
      root.classList.toggle("has-panel", !runner.element.hidden);
    };

    // With no walking controls the board is the only way back to the stops.
    const board = button("Job board", () => runner.board(), "quiet");
    toggle.after(board);
    board.classList.add("deck-board");

    const use = (id: string) => {
      if (travelling) return;
      ctx.state.setAt({ world: "deck", spot: id });
      if (id === "board") return runner.board();
      if (id === "chart") return runner.chart();
      const door = id.replace("bay-", "");
      const job = [runner.job, ...runner.jobs].find((j) => j?.steps.some((step) => step.door === door))!;
      return runner.stop(job, job.steps.findIndex((step) => step.door === door) + 1);
    };
    const openScene = () => {
      sceneHost.hidden = false;
      stage = createStage(sceneHost, scene.spec({
        start: (ctx.state.read().at?.world === "deck" && places.find((p) => p.id === ctx.state.read().at?.spot)?.x) || places.find((p) => p.id === "board")!.x,
        use, hint: () => runner.hint(),
        walker: () => stage?.walker ?? null,
      }), ctx);
      root.classList.remove("no-scene");
      toggle.textContent = "Work without the picture";
      refresh();
    };
    const closeScene = () => {
      stage?.destroy();
      stage = null;
      sceneHost.hidden = true;
      root.classList.add("no-scene");
      toggle.textContent = "Show the picture";
      if (runner.element.hidden) runner.board();
    };

    // Number keys answer the panel. The stage handles them only while its own dialogue is open.
    root.addEventListener("keydown", (event) => {
      if (travelling || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || runner.element.hidden) return;
      if (root.querySelector(".stage-dialogue:not([hidden])")) return;
      if (/^[1-9]$/.test(event.key) && runner.pick(Number(event.key))) event.preventDefault();
      else if (event.key === "Escape") { event.preventDefault(); runner.close(); root.querySelector<HTMLElement>(".stage-frame")?.focus({ preventScroll: true }); }
    }, { signal: ctx.signal });

    ctx.sound.setWorld("deck");
    if (ctx.mode === "quick") {
      sceneHost.hidden = true;
      root.classList.add("no-scene");
      toggle.remove();
    } else openScene();

    const asked = runner.jobs.find((job) => job.id === ctx.job);
    const started = runner.jobs.find((job) => { const now = runner.progress(job); return now.taken && !now.call; });
    const closed = runner.jobs.findLast((job) => runner.progress(job).call);
    if (asked) void (runner.progress(asked).taken ? runner.resume(asked) : runner.take(asked));
    else if (ctx.mode === "quick" && runner.jobs.length === 1 && !closed) {
      if (started) void runner.resume(started);
      else void runner.take(runner.jobs[0]!);
    }
    else { runner.job = started ?? closed ?? null; runner.board(); }

    return {
      pause: () => stage?.pause(),
      resume: () => stage?.resume(),
      destroy() { stage?.destroy(); stage = null; scene.destroy(); root.remove(); },
    };
  },
};
export default world;
