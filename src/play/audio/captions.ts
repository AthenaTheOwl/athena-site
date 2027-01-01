export interface Caption { clip: string; text: string }
type Listener = (caption: Caption | null) => void;
const listeners = new Set<Listener>();

/** Hear each caption as its line begins, and null when the clip is over. Returns a function that stops. */
export function onCaption(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function showCaption(caption: Caption | null): void {
  for (const listener of listeners) listener(caption);
}
