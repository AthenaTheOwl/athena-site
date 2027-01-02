import type { PlayEvent, Save, StatePort } from "../contracts";

import { position, preferences, timestamp, validEvent } from "./validation";

export const SAVE_NAME = "athena.play";
export const BROKEN_NAME = "athena.play.broken";
export const LOG_LIMIT = 500;
export function emptySave(now: string): Save {
  return { v: 1, startedAt: now, prefs: preferences({}), at: null, log: [] };
}

/** v1 is additive: keep unqualified calls and absent confidence as written. */
export function parseSave(text: string): Save | null {
  try {
    const data = JSON.parse(text);
    if (data?.v !== 1 || !timestamp(data.startedAt) || !Array.isArray(data.log)
      || !data.log.every((e: unknown) => validEvent(e, true)) || !position(data.at ?? null)) return null;
    return { v: 1, startedAt: data.startedAt, at: data.at ?? null, log: trimLog(data.log), prefs: preferences(data.prefs) };
  } catch {
    return null;
  }
}

/** Keep first visits (including stops), the current attempt, and the newest calls.
 * A repeated job.taken is a reset, never a duplicate to discard. */
export function trimLog(log: PlayEvent[], limit = LOG_LIMIT): PlayEvent[] {
  if (log.length <= limit) return log;
  const first = new Map<string, number>();
  const latest = new Map<string, number>();
  const priority: number[] = log.map((e, i) => {
    if (e.k === "door.opened" || e.k === "job.step") {
      const prior = first.get(e.door);
      if (prior === undefined || log[prior].t > e.t) first.set(e.door, i);
    }
    switch (e.k) {
      case "job.taken": latest.set("start " + e.job, i); break;
      case "job.step": latest.set("step " + e.job + " " + e.step, i); break;
      case "call.made": latest.set("call " + e.subject, i); return 2;
      case "playable.done": latest.set("play " + e.id, i); break;
      case "essay.opened": latest.set("essay " + e.slug, i); break;
      case "road.taken": latest.set("road " + e.from + " " + e.to, i); break;
    }
    return 0;
  });
  for (const i of latest.values()) {
    const e = log[i];
    if (e.k === "job.step" && i < (latest.get("start " + e.job) ?? -1)) continue;
    priority[i] = e.k === "call.made" && e.figures.forecast === 1 ? 5 : e.k === "job.taken" || e.k === "job.step" ? 4 : e.k === "call.made" ? 3 : 1;
  }
  for (const i of first.values()) priority[i] = 5;
  let extra = log.length - limit;
  for (let rank = 0; extra > 0 && rank <= 5; rank++) {
    for (let i = 0; i < log.length && extra > 0; i++) {
      if (priority[i] === rank) { priority[i] = -1; extra--; }
    }
  }
  return log.filter((_, i) => priority[i] >= 0);
}

/** Values are detached at the write boundary. Freeze each new branch once. */
function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

type Box = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function createStore(box: Box | null, now: () => string = () => new Date().toISOString()): StatePort & { refresh(): void } {
  let persistent = box !== null;
  let save = freeze(emptySave(now()));
  const listeners = new Set<(save: Readonly<Save>) => void>();

  // Another tab may have written since, so read before every change.
  let saved = false;
  const load = () => {
    if (!box || !persistent) return;
    try {
      const text = box.getItem(SAVE_NAME);
      if (text === null) { if (saved) save = freeze(emptySave(now())); saved = false; return; }
      const found = parseSave(text);
      if (found) { save = freeze(found); saved = true; return; }
      box.setItem(BROKEN_NAME, text);
      box.removeItem(SAVE_NAME);
      save = freeze(emptySave(now()));
      saved = false;
    } catch {
      persistent = false;
    }
  };
  const tell = () => { for (const listener of [...listeners]) listener(save); };
  const change = (next: (save: Save) => Save) => {
    load();
    save = freeze(next(save));
    if (box && persistent) {
      try { box.setItem(SAVE_NAME, JSON.stringify(save)); saved = true; } catch { persistent = false; }
    }
    tell();
  };
  load();

  return {
    get persistent() { return persistent; },
    read: () => save,
    record(world, event) {
      const item = structuredClone({ ...event, t: now(), world });
      if (!validEvent(item, false)) throw new TypeError("Invalid play event");
      change((s) => {
        // This forecast is scored only once. Check after reloading sibling tabs.
        if (item.k === "call.made" && (item.subject === "machine:extra-50" || item.figures.forecast === 1)
          && s.log.some(e => e.k === "call.made" && e.subject === item.subject
            && (e.figures.forecast === 1 || e.call === "keep" || e.call === "cut") && e.confidence !== undefined)) return s;
        return { ...s, log: trimLog([...s.log, item]) };
      });
    },
    setPrefs(patch) {
      change((s) => {
        const merged = { ...s.prefs, ...patch };
        if (patch.motion && !patch.mode) merged.mode = patch.motion === "reduced" ? "reduced" : "full";
        return { ...s, prefs: preferences(merged) };
      });
    },
    setAt(at) {
      if (!position(at)) throw new TypeError("Invalid play location");
      change((s) => ({ ...s, at: structuredClone(at) }));
    },
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    exportText: () => JSON.stringify(save, null, 2),
    erase() {
      try { box?.removeItem(SAVE_NAME); box?.removeItem(BROKEN_NAME); } catch { persistent = false; }
      save = freeze(emptySave(now()));
      saved = false;
      tell();
    },
    refresh() {
      if (!persistent) return;
      load();
      tell();
    },
  };
}
