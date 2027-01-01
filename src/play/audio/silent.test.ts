import { expect, test, vi } from "vitest";
import { createSound } from "./index";

test("starts locked, unlocks, and reports mute changes once", async () => {
  const sound = createSound();
  const heard = vi.fn();
  const stop = sound.onState(heard);
  expect(sound.state).toBe("locked");
  expect(sound.beat).toBeNull();
  await sound.unlock();
  sound.setMuted(true);
  sound.setMuted(true);
  stop();
  sound.setMuted(false);
  expect(heard.mock.calls.map(([s]) => s)).toEqual(["running", "muted"]);
  expect(sound.state).toBe("running");
  expect(sound.beat).toBeNull();
});
