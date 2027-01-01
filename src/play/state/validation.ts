// SPDX-License-Identifier: MIT
import type { Figures, PlayEvent, Prefs, Save, SoundBus, VisitorId } from "../contracts";

// A complete map keeps additions to VisitorId and both readers in sync.
const visitors: Record<VisitorId, true> = {
  student: true, domain: true, science: true, builder: true, ops: true, leads: true,
  commercial: true, curious: true, "ai-agents": true, security: true, energy: true,
};
export const isVisitor = (id: unknown): id is VisitorId => typeof id === "string" && Object.hasOwn(visitors, id);
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const door = (v: unknown): boolean => text(v) && /^(0[2-9]|1\d|2[0-6])$/.test(v);
const world = (v: unknown): boolean => v === "deck" || v === "city" || v === "road";
const volume = (v: unknown): v is number => typeof v === "number" && v >= 0 && v <= 1;
export const timestamp = (v: unknown): v is string =>
  text(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
export const position = (v: unknown): v is Save["at"] =>
  v === null || (object(v) && world(v.world) && (v.spot === undefined || text(v.spot)));
export const figures = (v: unknown): v is Figures =>
  object(v) && Object.entries(v).every(([name, value]) => text(name) && (Number.isFinite(value) || typeof value === "string"));

export function validEvent(e: unknown, restored: boolean): e is PlayEvent {
  if (!object(e) || !timestamp(e.t) || (!world(e.world) && e.world !== "page")) return false;
  switch (e.k) {
    case "door.opened": return door(e.door);
    case "job.taken": return text(e.job);
    case "job.step": return text(e.job) && door(e.door) && typeof e.step === "number" && Number.isSafeInteger(e.step)
      && e.step >= (restored ? 0 : 1) && (e.reading === undefined || figures(e.reading));
    case "essay.opened": return text(e.slug);
    case "road.taken": return text(e.from) && text(e.to);
    case "playable.done": return text(e.id) && figures(e.figures);
    case "call.made": return text(e.call) && text(e.outcome) && text(e.subject)
      && (/^(job|machine):[\w-]+$/.test(e.subject) || (restored && /^[\w-]+$/.test(e.subject)))
      && (e.confidence === 1 || e.confidence === 2 || e.confidence === 3 || (restored && e.confidence === undefined)
        || (e.confidence === 0 && e.subject.startsWith("machine:") && object(e.figures) && e.figures.certaintyPercent === 50))
      && figures(e.figures) && Array.isArray(e.doors) && e.doors.every(door);
    default: return false;
  }
}

/** Additive v1 migration. Never guess a visitor or a volume from a malformed value. */
export function preferences(input: unknown): Prefs {
  const p = object(input) ? input : {};
  const bus = (id: SoundBus) => {
    const entry = object(p.buses) ? p.buses[id] : undefined;
    return {
      volume: object(entry) && volume(entry.volume) ? entry.volume : 1,
      muted: object(entry) && entry.muted === true,
    };
  };
  const mode = p.mode === "full" || p.mode === "quick" || p.mode === "reduced" ? p.mode
    : p.motion === "reduced" || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "reduced" : "full";
  return {
    mode, motion: mode === "reduced" ? "reduced" : "auto",
    sound: p.sound === "on" ? "on" : "off", volume: volume(p.volume) ? p.volume : 0.7,
    captions: p.captions !== false, visitor: isVisitor(p.visitor) ? p.visitor : "curious",
    buses: { music: bus("music"), effects: bus("effects"), voice: bus("voice") },
  };
}
