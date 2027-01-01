type Param = Pick<AudioParam, "setValueAtTime" | "linearRampToValueAtTime" | "cancelScheduledValues">;
type Point = { t: number; v: number };

/** Straight-line fades that can be redirected while one is still running, without a jump. */
export class Fader {
  #param: Param;
  #points: Point[];

  constructor(param: Param, value: number, now: number) {
    this.#param = param;
    this.#points = [{ t: now, v: value }];
    param.setValueAtTime(value, now);
  }

  at(time: number): number {
    const points = this.#points;
    if (time <= points[0].t) return points[0].v;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (time < b.t) return a.v + ((b.v - a.v) * (time - a.t)) / (b.t - a.t);
    }
    return points[points.length - 1].v;
  }

  /** Head for a value, beginning at `start`. Fades already running carry on until then. */
  to(value: number, now: number, start: number, seconds: number): void {
    const from = Math.max(now, start);
    const kept = this.#points.filter((p) => p.t > now && p.t < from);
    const next = [{ t: now, v: this.at(now) }, ...kept];
    if (from > now) next.push({ t: from, v: this.at(from) });
    next.push({ t: from + seconds, v: value });
    this.#param.cancelScheduledValues(now);
    for (const p of next) this.#param.linearRampToValueAtTime(p.v, p.t);
    this.#points = next;
  }
}
