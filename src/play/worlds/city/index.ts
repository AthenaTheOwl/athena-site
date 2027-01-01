import type { Intensity, Running, Stage, WorldModule } from "../../contracts";
import { createStage } from "../../engine";
import { openBench } from "./bench";
import { loadClockwork } from "./clockface";
import { MACHINES } from "./machines";
import type { Outcome } from "./model";
import { STREET, WALK, WIDTH, type District } from "./plan";
import { brassOwl, keeper, streetLayers } from "./street";

/** Seconds of walking before the owl runs down. */
const SPRING = 45;

const world: WorldModule = {
  id: "city",
  mount(host, ctx) {
    const { manifest, state } = ctx;
    const copyOf = (id: string) => manifest.machines.find((m) => m.id === id);
    const machines = STREET.filter((b) => b.machine && copyOf(b.machine));
    const doorOf = (id: string) => manifest.doors.find((d) => d.id === id);

    // The latest call on each machine, read from the saved record, decides how its district turns.
    let calls = new Map<string, Outcome>(), opened = 0;
    const read = (restoring = false) => {
      const previous = calls.size;
      calls = new Map(); const doors = new Set<string>();
      for (const e of state.read().log) {
        if (e.k === "call.made") {
          const id = e.subject.replace(/^machine:/, "");
          if (machines.some((b) => b.machine === id)) { calls.set(id, e.outcome as Outcome); doors.add(e.doors[0]); }
        }
        if (e.k === "door.opened" && STREET.some((b) => b.door === e.door)) doors.add(e.door);
      }
      opened = doors.size;
      // The first three parts stay on. Only a new fourth machine earns the one-loop flourish.
      if (restoring || calls.size !== previous) {
        ctx.sound.setIntensity(Math.min(restoring ? 3 : 4, calls.size) as Intensity);
      }
    };
    read(true);
    let refreshScene: () => void = () => {};
    const unsubscribe = state.subscribe(() => { read(); refreshScene(); });
    const judged = (d: District) => { const b = machines.find((m) => m.district === d); return (b && calls.get(b.machine!)) ?? null; };
    const left = () => machines.filter((b) => !calls.has(b.machine!));
    const slipping = () => machines.filter((b) => calls.get(b.machine!) === "wrong");
    const progress = () => {
      const wrong = slipping();
      if (wrong.length) return `The gears slip at ${new Intl.ListFormat("en-US").format(wrong.map((b) => b.sign.toLowerCase()))}. Set it again and make a better call.`;
      return left().length ? `${calls.size} of ${machines.length} machines ${calls.size === 1 ? "is" : "are"} turning.` : "Every machine is turning, and so is the city.";
    };

    let wound = 1, bench: Running | null = null, hidden = false;
    if (ctx.mode === "quick") {
      const list = document.createElement("div");
      list.className = "city-quick";
      const summary = document.createElement("p");
      summary.textContent = progress();
      list.append(summary);
      host.append(list);
      for (const building of machines) {
        const machine = MACHINES.find((m) => m.id === building.machine)!;
        const copy = copyOf(machine.id)!;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = copy.title;
        button.addEventListener("click", () => {
          if (bench) return;
          list.hidden = true;
          bench = openBench(host, {
            machine, copy, ctx, page: doorOf(copy.door)!.page,
            onCall: progress,
            onClose() {
              bench?.destroy();
              bench = null;
              summary.textContent = progress();
              list.hidden = false;
              button.focus();
            },
          });
        });
        list.append(button);
        if (ctx.job === machine.id || ctx.job === copy.door) button.click();
      }
      return {
        pause() { bench?.pause(); }, resume() { bench?.resume(); },
        destroy() { unsubscribe(); bench?.destroy(); list.remove(); },
      };
    }
    const closeBench = (to?: string) => {
      if (!bench) return;
      bench.destroy(); bench = null;
      const root = host.querySelector<HTMLElement>(".stage"); if (root) root.hidden = false;
      if (!hidden) stage.resume();
      const label = to && [...host.querySelectorAll<HTMLButtonElement>(".stage-places button")].find((b) => b.textContent === to);
      if (label) label.focus({ preventScroll: true });
      host.scrollIntoView({ block: "nearest" }); stage.announce(progress());
    };
    const use = (id: string, label: string) => {
      const machine = MACHINES.find((m) => m.id === id), copy = copyOf(id);
      if (!machine || !copy || bench) return;
      stage.pause();
      host.querySelector<HTMLElement>(".stage")!.hidden = true;
      bench = openBench(host, { machine, copy, page: doorOf(copy.door)?.page ?? `/doors/${copy.door}/`, ctx, onCall: progress, onClose: () => closeBench(label) });
    };
    const plainDoor = async (id: string) => {
      const door = doorOf(id); if (!door) return;
      const { choice } = await stage.ask({ speaker: `Door ${id}`, text: door.hook.replace(/\s*\u2014\s*/g, ", "), choices: [{ id: "open", label: "Open the door" }, { id: "stay", label: "Stay on the street" }] });
      if (choice === "open") { const a = document.createElement("a"); a.href = door.page; host.append(a); a.click(); a.remove(); }
    };

    const spots = STREET.map((b) => {
      const label = b.machine ? `${b.sign}: set the machine` : `${b.sign}: door ${b.door}`;
      return { id: b.door, x: b.x, label, reach: Math.min(150, b.w / 2), use: async () => { b.machine ? use(b.machine, label) : await plainDoor(b.door); } };
    });
    const stage: Stage = createStage(host, {
      width: WIDTH, start: 300, speed: 420, groundAt: () => WALK, spots,
      layers: streetLayers({ sound: ctx.sound, judged, lamps: () => opened + 1, near: () => { const s = spots.find((p) => Math.abs(p.x - stage.walker.x) <= p.reach); return s?.id ?? null; } }),
      drawWalker: keeper,
      update(dt) { if (stage.walker.moving) wound = Math.max(0, wound - dt / SPRING); },
      owl: {
        name: "the owl",
        draw: (g, at, view) => brassOwl(g, at, view, wound),
        hint() {
          const tired = wound < 0.15, next = left()[0], wrong = slipping()[0]; wound = 1;
          const lead = tired ? "You wind the key. The owl ticks twice and opens its eyes. " : "";
          if (wrong) return `${lead}I can hear slipping at ${wrong.sign.toLowerCase()}. Read its reply again, then try a different setting.`;
          if (next) return `${lead}${next.sign} is still waiting. ${copyOf(next.machine!)!.question}`;
          return `${lead}Everything turns. Your calls are in the book, with how sure you were.`;
        },
      },
    }, ctx);

    refreshScene = () => stage.invalidate();
    loadClockwork(refreshScene, ctx.signal);
    const wanted = machines.find((b) => b.machine === ctx.job || b.door === ctx.job);
    if (wanted) use(wanted.machine!, spots.find((s) => s.id === wanted.door)!.label);
    return {
      pause() { hidden = true; bench ? bench.pause() : stage.pause(); },
      resume() { hidden = false; bench ? bench.resume() : stage.resume(); },
      destroy() { unsubscribe(); bench?.destroy(); bench = null; stage.destroy(); },
    };
  },
};
export default world;
