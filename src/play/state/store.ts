import type { PlayEvent, Prefs, Save, StatePort } from "../contracts";

export const SAVE_NAME = "athena.play";
export const BROKEN_NAME = "athena.play.broken";
export const LOG_LIMIT = 500;
const CURRENT = 1;

/** One step per version: migrations[1] turns a version 1 save into version 2. */
const migrations: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {};

const defaultPrefs: Prefs = { sound: "off", volume: 0.7, captions: true, motion: "auto", visitor: "curious" };

export function emptySave(now: string): Save {
  return { v: 1, startedAt: now, prefs: { ...defaultPrefs }, at: null, log: [] };
}

/** Returns null when the text is not a save this version can read. */
export function parseSave(text: string): Save | null {
  try {
    let data = JSON.parse(text) as Record<string, unknown>;
    while (typeof data?.v === "number" && data.v < CURRENT) {
      const step = migrations[data.v];
      if (!step) return null;
      data = step(data);
    }
    if (data?.v !== CURRENT || typeof data.startedAt !== "string" || !Array.isArray(data.log)) return null;
    const log = data.log as PlayEvent[];
    if (!log.every((event) => event && typeof event.k === "string" && typeof event.t === "string")) return null;
    return { v: 1, startedAt: data.startedAt, at: (data.at as Save["at"]) ?? null, log, prefs: { ...defaultPrefs, ...(data.prefs as object) } };
  } catch {
    return null;
  }
}

function signature(event: PlayEvent): string | null {
  switch (event.k) {
    case "door.opened": return `door ${event.door}`;
    case "essay.opened": return `essay ${event.slug}`;
    case "job.taken": return `job ${event.job}`;
    case "job.step": return `step ${event.job} ${event.step}`;
    case "road.taken": return `road ${event.from} ${event.to}`;
    case "playable.done": return `playable ${event.id}`;
    case "call.made": return null;
  }
}

/** Drops repeats first and keeps the earliest. Calls go last of all. */
export function trimLog(log: PlayEvent[], limit = LOG_LIMIT): PlayEvent[] {
  let extra = log.length - limit;
  if (extra <= 0) return log;
  const seen = new Set<string>();
  const kept = log.filter((event) => {
    const mark = signature(event);
    if (!mark || !seen.has(mark)) { if (mark) seen.add(mark); return true; }
    if (extra <= 0) return true;
    extra -= 1;
    return false;
  });
  for (const drop of [(e: PlayEvent) => e.k !== "call.made" && e.k !== "door.opened", (e: PlayEvent) => e.k !== "call.made", () => true]) {
    while (kept.length > limit) {
      const index = kept.findIndex(drop);
      if (index < 0) break;
      kept.splice(index, 1);
    }
  }
  return kept;
}

type Box = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function createStore(box: Box | null, now: () => string = () => new Date().toISOString()): StatePort & { refresh(): void } {
  let persistent = box !== null;
  let save = emptySave(now());
  const listeners = new Set<(save: Readonly<Save>) => void>();

  // Another tab may have written since, so read before every change.
  const load = () => {
    if (!box || !persistent) return;
    try {
      const text = box.getItem(SAVE_NAME);
      if (text === null) return;
      const found = parseSave(text);
      if (found) { save = found; return; }
      box.setItem(BROKEN_NAME, text);
      box.removeItem(SAVE_NAME);
    } catch {
      persistent = false;
    }
  };
  const tell = () => { for (const listener of [...listeners]) listener(save); };
  const change = (next: (save: Save) => Save) => {
    load();
    save = next(save);
    if (box && persistent) {
      try { box.setItem(SAVE_NAME, JSON.stringify(save)); } catch { persistent = false; }
    }
    tell();
  };
  load();

  return {
    get persistent() { return persistent; },
    read: () => save,
    record: (world, event) => change((s) => ({ ...s, log: trimLog([...s.log, { t: now(), world, ...event }]) })),
    setPrefs: (prefs) => change((s) => ({ ...s, prefs: { ...s.prefs, ...prefs } })),
    setAt: (at) => change((s) => ({ ...s, at })),
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    exportText: () => JSON.stringify(save, null, 2),
    erase() {
      try { box?.removeItem(SAVE_NAME); box?.removeItem(BROKEN_NAME); } catch { persistent = false; }
      save = emptySave(now());
      tell();
    },
    refresh() {
      save = emptySave(save.startedAt);
      load();
      tell();
    },
  };
}
