import type { Confidence, Figures } from "../../contracts";
import type { Stop } from "./stops/stop";

export interface Case {
  /** One panel per step of the job, loaded when the visitor gets there. */
  stops: (() => Promise<Stop>)[];
  /** For a wrong call, the stop (from 1) whose reading speaks against it. */
  recheck: Record<string, number>;
  /** A sentence about the visitor's own readings, set beside the reply. */
  own(readings: readonly (Figures | null)[], call: string): string;
  /** What the evidence cannot settle. */
  limit: string;
}

const mw = (value: number): string => `${value.toLocaleString("en-US")} MW`;

export const CASES: Record<string, Case> = {
  buildout: {
    stops: [
      () => import("./stops/grid").then((m) => m.default),
      () => import("./stops/chips").then((m) => m.default),
      () => import("./stops/leads").then((m) => m.default),
    ],
    recheck: { "as-approved": 1, paper: 1 },
    own([grid], call) {
      const planned = Number(grid?.["Your plan (MW)"]);
      if (!planned) return "";
      if (call === "as-approved") return planned >= 9000
        ? `Your own plan at the first stop, ${mw(planned)}, trusted the approvals too.`
        : `At the first stop you planned only ${mw(planned)}, well under the approvals you are now trusting.`;
      if (call === "paper") return planned < 4833
        ? `At the first stop you planned ${mw(planned)} and came up ${mw(4833 - planned)} short.`
        : `At the first stop you planned ${mw(planned)} yourself, which is not what people do for paper.`;
      if (planned > 4833) return `You would plan smaller now. Your first plan, ${mw(planned)}, was ${mw(planned - 4833)} over November's peaks.`;
      return planned === 4833 ? "Your first plan matched November's peaks exactly."
        : `Your first plan, ${mw(planned)}, was ${mw(4833 - planned)} under November's peaks.`;
    },
    limit: "The figures cover every approved large load on the ERCOT grid, not only data centers, and do not name a site. The next monthly overview could move them.",
  },
};

/** What the owl adds once it knows how sure the visitor was. */
export function onConfidence(right: boolean, confidence: Confidence): string {
  if (right) return ["You were not sure. The readings back you more than you backed yourself.", "You were fairly sure, and the readings agree.", "You were sure, and the readings agree."][confidence - 1]!;
  return ["You were not sure, and that was wise.", "You were fairly sure. One reading should have slowed you down.", "You were sure. A sure call against the evidence is the costly kind."][confidence - 1]!;
}
