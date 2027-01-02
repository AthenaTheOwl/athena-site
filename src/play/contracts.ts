// Shared types for the playable layer. Types only: nothing here runs.
// Additions are welcome by request. Existing fields do not change meaning.

// Identity
export type WorldId = "deck" | "city" | "road";
/** Two digits, "02" to "26". The manifest build checks that the door exists. */
export type DoorId = string;
export type VisitorId =
  | "student" | "domain" | "science" | "builder" | "ops" | "leads"
  | "commercial" | "curious" | "ai-agents" | "security" | "energy";
export type Figures = Record<string, number | string>;
export type Confidence = 1 | 2 | 3;
/** Zero is an explicit even chance on a two-way forecast. */
export type Forecast = 0 | Confidence;
export interface SourceRef { label: string; url: string; date: string; commit?: string }

// Sound
export type SoundBus = "music" | "effects" | "voice";
export type CueName =
  | "step" | "open" | "close" | "choose" | "call" | "lit" | "turn" | "lever" | "page" | "owl" | "error";
export type SoundWorld = WorldId | "page";
export type Intensity = 0 | 1 | 2 | 3 | 4;
export type SoundState = "locked" | "running" | "muted" | "suspended";
export interface SoundPort {
  /** Call synchronously inside a click or key press. */
  unlock(): Promise<void>;
  setWorld(world: SoundWorld): void;
  /** Takes effect at the next bar. The engine resolves level 4 after one loop. */
  setIntensity(level: Intensity): void;
  cue(name: CueName): void;
  /** One voice and caption at a time. Cut clears older lines (default), wait appends.
   * Abort on navigation. Hiding the page or muting speech cancels the queue. */
  say(clipId: string, signal?: AbortSignal, policy?: "wait" | "cut"): Promise<void>;
  /** Master and bus controls run from 0 to 1. The gain is the square of the setting. */
  setBusVolume(bus: SoundBus, value: number): void;
  setBusMuted(bus: SoundBus, muted: boolean): void;
  /** Notify the engine of user input to restore music after idle. */
  activity(): void;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  readonly state: SoundState;
  /** Continuous fractional beats since the first music downbeat, or null without a running transport. */
  readonly beat: number | null;
  /** Returns a function that removes the listener. */
  onState(listener: (state: SoundState) => void): () => void;
}

// Saved record
export type PlayMode = "full" | "quick" | "reduced";
export type CallSubject = `job:${string}` | `machine:${string}`;
/** call is the choice id. outcome is the code attached to that choice. */
interface CallMade {
  k: "call.made"; subject: CallSubject; call: string; confidence: Forecast;
  outcome: string; figures: Figures; doors: DoorId[];
}
export type PlayEventBody =
  | { k: "door.opened"; door: DoorId }
  /** Each job.taken starts a fresh attempt. Steps count from 1 within it. */
  | { k: "job.taken"; job: string }
  | { k: "job.step"; job: string; step: number; door: DoorId; reading?: Figures }
  | CallMade
  | { k: "road.taken"; from: string; to: string }
  | { k: "playable.done"; id: string; figures: Figures }
  | { k: "essay.opened"; slug: string };
/** Restored v1 calls can lack confidence and a subject prefix. Time is UTC ISO 8601 with milliseconds. */
type SavedCall = Omit<CallMade, "subject" | "confidence"> & { subject: string; confidence?: Forecast };
export type PlayEvent = { t: string; world: SoundWorld } & (Exclude<PlayEventBody, CallMade> | SavedCall);
export interface Prefs {
  sound: "on" | "off";
  volume: number;
  captions: boolean;
  buses: Record<SoundBus, { volume: number; muted: boolean }>;
  mode: PlayMode;
  /** Legacy projection of mode, kept for older clients. */
  motion: "auto" | "reduced";
  visitor: VisitorId;
}
export interface Save {
  v: 1;
  startedAt: string;
  prefs: Prefs;
  at: { world: WorldId; spot?: string } | null;
  log: PlayEvent[];
}
export interface StatePort {
  read(): Readonly<Save>;
  record(world: SoundWorld, event: PlayEventBody): void;
  setPrefs(change: Partial<Prefs>): void;
  setAt(at: Save["at"]): void;
  subscribe(listener: (save: Readonly<Save>) => void): () => void;
  exportText(): string;
  erase(): void;
  /** False when the browser blocks storage and the record lives in memory. */
  readonly persistent: boolean;
}

// Content
export interface Choice { id: string; label: string; outcome: string; reply: string; section?: string }
export interface JobStep { door: DoorId; title: string; text: string; playable?: string; reading?: Figures; sources: SourceRef[] }
export interface Job {
  id: string; world: WorldId; title: string; question: string;
  steps: JobStep[];
  /** Each choice carries its own reply, so a wrong call reads differently. */
  calls: Choice[];
  caseDoor: DoorId;
}
export interface MachineCopy { id: string; door: DoorId; title: string; question: string; text: string; calls: Choice[]; sources: SourceRef[] }
export interface Scene { id: string; door?: DoorId; title: string; text: string }
export interface PlayableMeta { id: string; title: string; summary: string; doors: DoorId[]; essay?: string; sources: SourceRef[] }
export interface Excerpt { id: string; title: string; text: string; credit: string; url?: string }
export interface DoorEntry {
  id: DoorId; name: string; status: string; hook: string;
  lines: Partial<Record<VisitorId, string>>;
  world: "deck" | "city"; repo: string; live: string | null; page: string;
  linked: DoorId[]; playable?: string;
}
export interface EssayEntry { slug: string; title: string; date: string; minutes: number; doors: DoorId[]; playable?: string }
export interface Manifest {
  doors: DoorEntry[]; links: [DoorId, DoorId][]; essays: EssayEntry[];
  jobs: Job[]; machines: MachineCopy[]; scenes: Scene[]; playables: PlayableMeta[]; excerpts: Excerpt[];
}

// Modules
export interface Running { pause(): void; resume(): void; destroy(): void }
export type Motion = "full" | "reduced";
export interface PlayableContext {
  place: "essay" | "door" | "world"; motion: Motion; signal: AbortSignal;
  sound: Pick<SoundPort, "cue">;
  emit(event: { k: "playable.done"; figures: Figures }): void;
}
export interface PlayableModule { mount(host: HTMLElement, ctx: PlayableContext): Running }
export interface WorldContext {
  manifest: Manifest; state: StatePort; sound: SoundPort; motion: Motion; mode: PlayMode;
  /** Aborts when the page is about to change. */
  signal: AbortSignal;
  job?: string;
}
export interface WorldModule { id: WorldId; mount(host: HTMLElement, ctx: WorldContext): Running }

/** A page panel such as the sky or the book. Works without a world. */
export interface PanelModule { mount(host: HTMLElement, ctx: WorldContext): Running }

/** Paragraph numbers, counted from 1, that remain when an essay is shortened. */
export interface Fold { essay: string; keep: number[] }

// Engine. World units: height is always 900, width follows the screen (640 to 2000).
export interface View { x: number; width: number; height: 900; time: number; motion: Motion; quality: Quality }
export interface Quality {
  /** Pixel ratio cap. */
  scale: 2 | 1.5 | 1;
  /** False when rain, reflections and glows should be skipped. */
  effects: boolean;
  fps: 60 | 30;
}
export interface LayerSpec {
  id: string;
  /** 0 stays fixed like a far sky, 1 moves with the ground, above 1 is foreground. */
  depth: number;
  /** Skipped when the engine drops effects. */
  effect?: boolean;
  /** Image strips laid left to right from x, in world units. */
  images?: { src: string; x: number; y: number; width: number; height: number }[];
  /** Draw in world units. The engine has already applied the camera for this depth. */
  draw?(g: CanvasRenderingContext2D, view: View): void;
}
export interface Spot {
  id: string; x: number; label: string;
  /** How close the visitor must be to use it. Default 90. */
  reach?: number;
  use(): void | Promise<void>;
}
export interface Walker { x: number; readonly y: number; facing: -1 | 1; moving: boolean }
export interface SceneSpec {
  width: number;
  start: number;
  /** Units per second. Default 320. */
  speed?: number;
  groundAt(x: number): number;
  layers: LayerSpec[];
  spots: Spot[];
  drawWalker(g: CanvasRenderingContext2D, walker: Walker, view: View): void;
  owl?: OwlSpec;
  /** Called once per frame before drawing. Seconds since the last frame. */
  update?(dt: number, view: View): void;
}
export interface OwlSpec {
  name: string;
  draw(g: CanvasRenderingContext2D, at: { x: number; y: number; speaking: boolean }, view: View): void;
  /** What the owl says when asked. Called each time. */
  hint(): string;
}
export interface DialogueSpec {
  speaker: string; text: string;
  choices?: { id: string; label: string }[];
  /** Ask how sure the visitor is after a choice. */
  confidence?: boolean;
}
/** choice is null when the visitor closed the dialogue or there was nothing to choose. */
export interface DialogueResult { choice: string | null; confidence?: Confidence }
export interface Stage extends Running {
  /** Request one redraw after a still scene changes. */
  invalidate(): void;
  readonly walker: Readonly<Walker>;
  readonly quality: Quality;
  ask(dialogue: DialogueSpec): Promise<DialogueResult>;
  /** Walks to a spot, or cuts to it when motion is reduced. Does not use it. */
  goTo(spotId: string): Promise<void>;
  /** Reads a short result to screen readers. */
  announce(text: string): void;
}
export type CreateStage = (host: HTMLElement, scene: SceneSpec, ctx: Pick<WorldContext, "sound" | "motion" | "signal">) => Stage;
