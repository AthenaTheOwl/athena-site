import type { Confidence, Figures, Job, Manifest, SoundPort, StatePort, Motion } from "../../contracts";
import { caseLink, finishJob } from "../../cases";
import { finding, purpose, route, station } from "./brief";
import { CASES, onConfidence } from "./cases";
import { nextStop, openedDoors, progressOf, type Progress } from "./progress";
import { button, dateWords, h } from "./stops/stop";

export interface RunnerContext {
  manifest: Manifest; state: StatePort; sound: SoundPort; motion: Motion; signal: AbortSignal;
  /** Takes the visitor to a place in the scene. Resolves false when they walked off instead. */
  travel(place: string): Promise<boolean>;
  announce(text: string): void;
  light(share: number): boolean;
  /** Called after anything that changes what the scene should show. */
  changed(): void;
}

const SURE: [Confidence, string][] = [[1, "Not sure"], [2, "Fairly sure"], [3, "Sure"]];
/** One full pass of the closing music, in milliseconds. */
const CLOSING = 27_000;

/** Runs the jobs in one panel. It knows nothing about the picture, so it works the same with the scene switched off. */
export class Runner {
  readonly element = h("section", { class: "deck-panel", "aria-live": "off" });
  readonly path = h("ol", { class: "deck-path", "aria-label": "Assignment progress" });
  readonly jobs: Job[];
  job: Job | null = null;
  #ctx: RunnerContext;
  #view = new AbortController();
  #visit = 0;

  constructor(ctx: RunnerContext) {
    this.#ctx = ctx;
    this.jobs = ctx.manifest.jobs.filter((job) => job.world === "deck" && CASES[job.id]);
    this.element.hidden = true;
    ctx.signal.addEventListener("abort", () => this.#view.abort());
  }

  progress(job: Job): Progress { return progressOf(this.#ctx.state.read().log, job); }

  #route(job: Job, current: number | null) {
    this.path.replaceChildren(...route(job, this.progress(job), current));
  }

  #show(title: string, where: string, ...body: (Node | string | false)[]): HTMLElement {
    this.#view.abort();
    this.#view = new AbortController();
    const heading = h("h2", { tabindex: -1, id: "deck-title" }, title);
    this.element.setAttribute("aria-labelledby", "deck-title");
    this.element.replaceChildren(
      h("header", {}, h("div", {}, where && h("p", { class: "deck-where" }, where), heading), button("Close", () => this.close(), "quiet")),
      ...body.filter((part): part is Node | string => !!part),
    );
    this.element.hidden = false;
    this.element.scrollTop = 0;
    this.#frame();
    heading.focus({ preventScroll: true });
    return heading;
  }

  // Establish the two-column layout before measuring it. On a phone the previous
  // reading can be several screens long. Keep the route and destination together.
  #frame() {
    this.#ctx.changed();
    const top = this.path.getBoundingClientRect().top;
    if (top < 0 || top > innerHeight * 0.4) this.path.scrollIntoView({ block: "start" });
  }

  close(): void {
    if (this.element.hidden) return;
    this.#view.abort();
    this.element.hidden = true;
    this.#ctx.sound.cue("close");
    this.#ctx.changed();
  }

  /** Presses the numbered choice on show, if there is one. */
  pick(n: number): boolean {
    const choice = this.element.hidden ? undefined : this.element.querySelectorAll<HTMLButtonElement>("button.pick")[n - 1];
    choice?.click();
    return !!choice;
  }

  board(): void {
    this.#ctx.sound.cue("open");
    const open = this.jobs.filter((job) => !this.progress(job).call);
    const only = this.jobs.length === 1 ? this.jobs[0] : undefined;
    if (only) this.#route(only, null);
    else this.path.replaceChildren();
    this.#show(only?.title ?? "Questions open tonight", "Job board",
      h("ul", { class: "deck-jobs" }, ...this.jobs.map((job) => {
        const now = this.progress(job), stop = nextStop(now);
        const label = now.call ? "Read your call again" : now.taken ? (stop < 0 ? "Make the call" : `Carry on at stop ${stop + 1}`) : "Take this job";
        const action = button(label, () => void (now.taken ? this.resume(job) : this.take(job)), job === open[0] ? "main pick" : "pick");
        return h("li", {}, !only && h("h3", {}, job.title), h("p", {}, job.question),
          now.call ? h("div", { class: "deck-pair" }, action, this.#replay(job)) : action,
          !now.call && stop >= 0 && h("p", { class: "deck-guide" },
            `Next stop · ${station(job.steps[stop]!)}`),
          job.id === "buildout" && !now.call && h("p", { class: "deck-brief" },
            "Log a reading to go to the next door automatically. After three stops, choose which claim to publish."));
      })));
  }

  #replay(job: Job) {
    return button("Replay from the first door", () => void this.take(job), "main");
  }

  async take(job: Job): Promise<void> {
    this.job = job;
    this.#ctx.state.record("deck", { k: "job.taken", job: job.id });
    this.#ctx.sound.cue("open");
    this.#ctx.sound.setIntensity(0);
    this.#ctx.light(1);
    await this.#goTo(1);
  }

  async resume(job: Job): Promise<void> {
    this.job = job;
    const now = this.progress(job), stop = nextStop(now);
    this.#music(now);
    if (now.call) return this.reply(job);
    if (stop < 0) return this.call(job);
    await this.#goTo(stop + 1);
  }

  #music(now: Progress): void {
    this.#ctx.sound.setIntensity(Math.min(3, now.readings.filter(Boolean).length) as 0 | 1 | 2 | 3);
  }

  async #goTo(stop: number): Promise<void> {
    const job = this.job!, visit = ++this.#visit;
    const step = job.steps[stop - 1]!;
    this.#route(job, stop);
    this.#view.abort();
    // Keep the destination and its purpose in view throughout the automatic walk.
    this.element.removeAttribute("aria-labelledby");
    this.element.replaceChildren(h("div", { class: "deck-transit", role: "status" },
      h("p", { class: "deck-where" }, `On the way to door ${step.door}`),
      h("h2", {}, station(step)), h("p", {}, purpose(step))));
    this.element.hidden = false;
    this.element.scrollTop = 0;
    this.#frame();
    const arrived = await this.#ctx.travel(`bay-${step.door}`);
    if (visit !== this.#visit || this.#ctx.signal.aborted) return;
    if (arrived) await this.stop(job, stop);
    else this.board();
  }

  /** Opens one stop, counted from 1. */
  async stop(job: Job, n: number): Promise<void> {
    this.job = job;
    this.#visit += 1;
    const visit = this.#visit;
    const step = job.steps[n - 1]!;
    if (!this.progress(job).taken) this.#ctx.state.record("deck", { k: "job.taken", job: job.id });
    if (!openedDoors(this.#ctx.state.read().log).has(step.door)) {
      this.#ctx.state.record("deck", { k: "door.opened", door: step.door });
      this.#ctx.sound.cue("lit");
    } else this.#ctx.sound.cue("open");
    const host = h("div", { class: "deck-bench" }, h("p", {}, "Opening the figures."));
    const door = this.#ctx.manifest.doors.find((d) => d.id === step.door)!;
    this.#route(job, n);
    this.#show(step.title, `Stop ${n} of ${job.steps.length}  ·  Door ${step.door}`,
      purpose(step) && h("p", { class: "deck-brief" }, purpose(step)), host, this.#sources(job, n, door.page, door.name));
    const { signal } = this.#view;
    try {
      if (step.playable) {
        const { playStep } = await import("../../shell/playables");
        const reading = await playStep(host, step.playable, signal);
        if (reading && !signal.aborted && visit === this.#visit) this.#logged(job, n, reading);
        return;
      }
      const bench = await CASES[job.id]!.stops[n - 1]!();
      if (signal.aborted || visit !== this.#visit) return;
      host.replaceChildren();
      const now = this.progress(job);
      const next = now.call ? -1 : now.readings.findIndex((reading, i) => !reading && i !== n - 1);
      bench.mount(host, {
        next: next < 0 ? "Your verdict" : station(job.steps[next]!),
        motion: this.#ctx.motion, signal,
        cue: (name) => this.#ctx.sound.cue(name),
        announce: this.#ctx.announce,
        light: this.#ctx.light,
        log: (reading) => this.#logged(job, n, reading),
      });
      // A portrait screen stacks the stop under the roof. Keep the first
      // action above the fixed sound controls once the walk has finished.
      const action = host.querySelector("button");
      if (action && action.getBoundingClientRect().bottom > innerHeight - 80
          && this.element.getBoundingClientRect().top > innerHeight * 0.3) {
        this.element.scrollIntoView({ block: "start" });
      }
    } catch (error) {
      if (signal.aborted || visit !== this.#visit) return;
      console.error(error);
      if (!step.reading) {
        host.replaceChildren(h("p", {}, step.text), button("Try again", () => void this.stop(job, n), "main"));
        return;
      }
      // The written finding stands in, and the job can still go on.
      host.replaceChildren(h("p", {}, "This one did not load. Here is what it shows."), h("p", {}, step.text),
        button("Log this reading", () => this.#logged(job, n, step.reading ?? {}), "main"));
    }
  }

  #sources(job: Job, n: number, page: string, name: string): HTMLElement {
    return h("details", { class: "deck-sources" }, h("summary", {}, "Where the figures come from"),
      h("ul", {}, ...job.steps[n - 1]!.sources.map((source) =>
        h("li", {}, h("a", { href: source.url, rel: "noopener" }, source.label), `, ${dateWords(source.date)}`)),
        h("li", {}, h("a", { href: page }, `Door ${job.steps[n - 1]!.door}, ${name}`))));
  }

  #logged(job: Job, n: number, reading: Figures): void {
    this.#ctx.state.record("deck", { k: "job.step", job: job.id, step: n, door: job.steps[n - 1]!.door, reading });
    const now = this.progress(job);
    this.#music(now);
    this.#ctx.sound.cue("step");
    const stop = nextStop(now);
    if (now.call) void this.call(job);
    else if (stop < 0) void this.call(job);
    else void this.#goTo(stop + 1);
  }

  /** The call itself, then how sure the visitor is. Nothing is saved until both are given. */
  call(job: Job): void {
    this.job = job;
    this.#visit += 1;
    const now = this.progress(job);
    this.#ctx.sound.cue("open");
    this.#route(job, job.steps.length + 1);
    const readings = job.steps.map((step, i) => {
      const figures = Object.entries(now.readings[i] ?? {}).map(([name, value]) =>
        h("div", {}, h("dt", {}, name), h("dd", {}, value.toLocaleString("en-US"))));
      return h("li", {}, h("details", {},
        h("summary", {}, h("span", {}, h("strong", {}, station(step) + ". "), finding(step.door, now) || step.text)),
        h("dl", {}, ...figures), button("Look again", () => void this.#goTo(i + 1), "quiet")));
    });
    this.#show(job.title, "Your three readings",
      h("ol", { class: "deck-readings" }, ...readings),
      h("h3", {}, job.id === "buildout" ? "Which claim would you publish?" : "Make the call"),
      h("div", { class: "deck-calls" }, ...job.calls.map((choice) => button(choice.label, () => {
        this.#ctx.sound.cue("choose");
        this.#show("How sure are you?", "Your call",
          h("p", {}, choice.label),
          h("div", { class: "deck-pair" }, ...SURE.map(([confidence, label]) => button(label, () => this.#close(job, choice.id, confidence), "pick"))),
          button("Change the call", () => this.call(job), "quiet"));
      }, "pick"))));
  }

  #close(job: Job, id: string, confidence: Confidence): void {
    const readings = this.progress(job).readings;
    const figures: Figures = Object.assign({}, ...readings.filter(Boolean));
    const choice = finishJob(this.#ctx.state, job, id, confidence, figures);
    this.#ctx.sound.cue("call");
    if (choice.outcome === "right") {
      this.#ctx.sound.setIntensity(4);
      const timer = setTimeout(() => this.#ctx.sound.setIntensity(0), CLOSING);
      this.#ctx.signal.addEventListener("abort", () => clearTimeout(timer));
    } else this.#ctx.sound.setIntensity(1);
    this.reply(job);
  }

  /** The answer to the call on record. */
  reply(job: Job): void {
    this.job = job;
    this.#visit += 1;
    const now = this.progress(job);
    const made = now.call!;
    const choice = job.calls.find((call) => call.id === made.id)!;
    const kit = CASES[job.id]!, right = choice.outcome === "right";
    const again = kit.recheck[choice.id];
    const door = this.#ctx.manifest.doors.find((d) => d.id === job.caseDoor)!;
    const own = kit.own(now.readings, choice.id);
    this.#route(job, job.steps.length + 1);
    this.#show(right ? "The evidence is with you" : "The evidence is against you", `You called it: ${choice.label}`,
      h("p", { class: `deck-said ${right ? "good" : "bad"}` }, choice.reply),
      own && h("p", {}, own),
      h("p", {}, onConfidence(right, made.confidence)),
      h("h3", {}, "What this cannot tell you"), h("p", {}, kit.limit),
      h("div", { class: "deck-next" },
        h("a", { tabindex: 0, class: "deck-button main", href: caseLink(door.page, job, choice) }, `Open the case file at door ${door.id}`),
        !right && again ? button(`Check stop ${again} again`, () => void this.#goTo(again)) : null,
        button(right ? "Make a different call" : "Change the call", () => this.call(job), "quiet"),
        this.jobs.length > 1 ? button("Back to the board", () => this.board(), "quiet") : null,
        h("a", { tabindex: 0, class: "deck-button quiet", href: "/play/book/" }, "See it in the book"), this.#replay(job)));
  }

  chart(): void {
    const { log } = this.#ctx.state.read(), lit = openedDoors(log);
    const doors = this.#ctx.manifest.doors.filter((door) => door.world === "deck");
    const opened = doors.filter((door) => lit.has(door.id));
    const joined = this.#ctx.manifest.links.filter(([a, b]) => lit.has(a) && lit.has(b)).length;
    this.#ctx.sound.cue("open");
    this.path.replaceChildren();
    this.#show("What you have lit so far", "Chart",
      h("p", {}, opened.length
        ? `${opened.length} of the ${doors.length} doors on this deck are lit, with ${joined} ${joined === 1 ? "line" : "lines"} between lit doors.`
        : "Nothing is lit yet. Every stop you open lights its door here."),
      opened.length > 0 && h("ul", { class: "deck-lit" }, ...opened.map((door) => h("li", {}, h("a", { href: door.page }, `Door ${door.id}, ${door.name}`)))),
      h("p", {}, h("a", { href: "/play/sky/" }, "See the whole sky")));
  }

  /** What the owl says when asked. */
  hint(): string {
    const job = this.job;
    if (!job) return "The board has a question on it. Take the job and I will walk you to the first stop.";
    const now = this.progress(job);
    if (now.call) return now.call.outcome === "right" ? "That one is closed. Open the case file if you want the working." : "I would look at that reading again before you let the call stand.";
    const stop = nextStop(now);
    return stop < 0 ? "You have all three readings. Go to the board and make the call." : `Stop ${stop + 1} is at door ${job.steps[stop]!.door}. Follow the light on the deck.`;
  }
}
