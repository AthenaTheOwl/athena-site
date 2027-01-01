import type { StatePort } from "../contracts";
import { createStore, SAVE_NAME } from "./store";

let store: ReturnType<typeof createStore> | undefined;

function storage(): Storage | null {
  try {
    const box = window.localStorage;
    box.setItem(`${SAVE_NAME}.test`, "1");
    box.removeItem(`${SAVE_NAME}.test`);
    return box;
  } catch {
    return null;
  }
}

/** One record per visit. Opening it writes nothing; the first change does. */
export function openState(): StatePort {
  if (!store) {
    const opened = createStore(storage());
    addEventListener("storage", (event) => {
      if (event.key === SAVE_NAME || event.key === null) opened.refresh();
    });
    store = opened;
  }
  return store;
}

/** True when this visitor has already started a record. */
export function hasSave(): boolean {
  try { return window.localStorage.getItem(SAVE_NAME) !== null; } catch { return false; }
}
