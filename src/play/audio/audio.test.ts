// SPDX-License-Identifier: MIT
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { onCaption } from "./captions";
import { BAR, BARS, barTime, LOOP, nextBar } from "./clock";
import { Fader } from "./fader";
import { expression } from "./mix";
import { CEILING, SMOOTH } from "./output";
import { phases, truePeak } from "./browser/peaks";
import { line as cityLine } from "./scores/city";
import { line as deckLine } from "./scores/deck";
import { answer, line as roadLine } from "./scores/road";
import { CHORDS, ROOTS } from "./scores/shared";
import { checkStems, type StemList, LEVEL_BYTES } from "./stems";
import stems from "./stems/stems.json";
import { clips, runCaptions, transcript } from "./voice";

describe("clock", () => {
  test("eight bars are a whole number of samples at both common rates", () => {
    expect(LOOP * 48000).toBeCloseTo(960_000, 5);
    expect(LOOP * 44100).toBeCloseTo(882_000, 5);
  });
  test("finds the coming bar line", () => {
    expect(nextBar(5, 10)).toBe(0);
    expect(nextBar(10, 10)).toBe(0);
    expect(nextBar(10.01, 10)).toBe(1);
    expect(nextBar(barTime(7, 10), 10)).toBe(7);
  });
});

describe("fader", () => {
  const param = () => ({ setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
  test("waits for its start, then moves in a straight line", () => {
    const fader = new Fader(param() as never, 0, 0);
    fader.to(1, 1, 2, 4);
    expect([1, 2, 4, 6, 9].map((t) => fader.at(t))).toEqual([0, 0, 0.5, 1, 1]);
  });
  test("turns round in the middle of a fade without a jump", () => {
    const target = param(), fader = new Fader(target as never, 0, 0);
    fader.to(1, 0, 0, 4);
    fader.to(0, 1, 2, 2);
    expect([1, 2, 3, 4].map((t) => fader.at(t))).toEqual([0.25, 0.5, 0.25, 0]);
    expect(target.linearRampToValueAtTime.mock.calls.slice(-3)).toEqual([[0.25, 1], [0.5, 2], [0, 4]]);
  });
});

describe("scores", () => {
  test("over two minutes each layer varies without cutting out", () => {
    for (const layer of ["bed", "pulse", "bass", "melody", "lift"] as const) {
      const changes = Array.from({ length: 10 }, (_, i) => expression(layer, i));
      expect(Math.max(...changes)).toBe(1);
      expect(Math.min(...changes)).toBeGreaterThan(0.5);
      expect(new Set(changes).size).toBeGreaterThanOrEqual(5);
    }
  });
  const inScale = (note: number) => [0, 2, 3, 5, 7, 8, 10].includes((note - 2 + 120) % 12);
  test("every chord, root and tune stays in D minor", () => {
    expect(CHORDS).toHaveLength(BARS);
    expect(ROOTS).toHaveLength(BARS);
    const notes = [...CHORDS.flat(), ...ROOTS, ...[deckLine, cityLine, roadLine, answer].flat().map((n) => n[2])];
    expect(notes.filter((note) => !inScale(note))).toEqual([]);
  });
  test.each([["deck", deckLine], ["city", cityLine], ["road", roadLine], ["answer", answer]])("the %s tune fits its bars", (_, tune) => {
    for (const [bar, beat, , beats] of tune) {
      expect(bar).toBeLessThan(BARS);
      expect(beat + beats).toBeLessThanOrEqual(4);
    }
  });
  test("a bar is four beats at 96", () => expect(BAR).toBeCloseTo(2.5, 10));
});

describe("master", () => {
  test("the meter detects intersample peaks on a quarter-rate sine", () => {
    const wave = Float32Array.from({ length: 1024 }, (_, i) => Math.sin(Math.PI * (i + 0.5) / 2));
    expect(Math.max(...wave)).toBeLessThan(0.71);
    const data = { length: wave.length, numberOfChannels: 1, getChannelData: () => wave };
    expect(truePeak(data)).toBeGreaterThan(-0.01);
  });

  test("even the worst sum of FIR weights stays below -1 dB for each phase", () => {
    // For any signal bounded by CEILING, each interpolated value is bounded
    // by CEILING times the sum of absolute weights of the composite filter.
    for (const phase of [[1], ...phases]) {
      const combined = new Float64Array(SMOOTH.length + phase.length - 1);
      SMOOTH.forEach((a, i) => phase.forEach((b, j) => { combined[i + j] += a * b; }));
      const worst = CEILING * combined.reduce((n, weight) => n + Math.abs(weight), 0);
      expect(20 * Math.log10(worst)).toBeLessThan(-1);
    }
  });
});

describe("stems", () => {
  const stem = { name: "rain", layer: "bed" as const, gain: 1, source: "s", licence: "l" };
  const formats = ["webm", "m4a"].map((ext) => ({ ext, start: 12_000, end: 1_932_000 }));
  test("the list matches the files in the folder and the size limit", () => {
    const sizes: Record<string, number> = {};
    for (const world of ["deck", "city", "road"]) {
      const folder = join(import.meta.dirname, "stems", world);
      if (!existsSync(folder)) continue;
      for (const file of readdirSync(folder)) sizes[`${world}/${file}`] = statSync(join(folder, file)).size;
    }
    expect(checkStems(stems as StemList, sizes)).toEqual([]);
  });
  test("accepts forty seconds in two formats", () => {
    expect(checkStems({ deck: { rate: 48000, formats, stems: [stem] } }, { "deck/rain.webm": 480_000, "deck/rain.m4a": 480_000 })).toEqual([]);
  });
  test("reports missing and unlisted files, too much data, no fallback, no bed and a loop off the bar", () => {
    const list: StemList = {
      deck: { rate: 48000, formats, stems: [stem] },
      city: { rate: 48000, formats: [{ ext: "webm", start: 12_000, end: 1_932_001 }], stems: [{ ...stem, layer: "drums" as never }] },
    };
    expect(checkStems(list, { "deck/rain.webm": LEVEL_BYTES + 1, "city/rain.webm": 1, "road/x.webm": 1 })).toEqual([
      expect.stringContaining("deck webm is"), "deck/rain.m4a has no file",
      "city needs a fallback format", "city has no bed", "city/rain names no layer", "city webm does not loop on whole bars",
      "road/x.webm is not listed",
    ]);
  });
});

describe("voice", () => {
  afterEach(() => { vi.useRealTimers(); });
  const clip = { id: "a", seconds: 2, source: "s", licence: "l", lines: [{ at: 0, text: "One." }, { at: 1, text: "Two." }] };

  test("each listed clip has captions in order, inside its length", () => {
    for (const c of clips) {
      expect(c.lines.length).toBeGreaterThan(0);
      expect(c.source && c.licence).toBeTruthy();
      c.lines.forEach((l, i) => { expect(l.at).toBeLessThan(c.seconds); if (i) expect(l.at).toBeGreaterThan(c.lines[i - 1].at); });
    }
  });
  test("captions follow the clip, then clear", async () => {
    vi.useFakeTimers();
    const heard: (string | null)[] = [], stop = onCaption((c) => heard.push(c && c.text));
    let now = 0;
    const done = runCaptions(clip, () => now, new AbortController().signal);
    now = 1.1; vi.advanceTimersByTime(100);
    now = 2.1; vi.advanceTimersByTime(100);
    await done;
    stop();
    expect(heard).toEqual(["One.", "Two.", null]);
    expect(transcript(clip)).toBe("One. Two.");
  });
});
