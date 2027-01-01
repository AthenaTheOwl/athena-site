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
  judge: {
    stops: [
      () => import("./stops/judges").then((m) => m.default),
      () => import("./stops/failures").then((m) => m.default),
      () => import("./stops/refunds").then((m) => m.default),
    ],
    recheck: { alone: 1, never: 1 },
    own([first, , pair], call) {
      const trusted = first?.["Your ruling on the first judge"] === "let it grade", half = pair?.["Your score for the pair"] === "half marks";
      if (call === "alone") return half
        ? "At the last stop you gave half marks to a judge that never showed it had read the refund. Alone, this one could do the same unseen."
        : pair?.["Your score for the pair"] ? "At the last stop you gave zero to a judge that missed one fact. You would want to know if this one did that." : "";
      if (call === "never") return trusted ? "You let the first judge grade, and it scored 0.40. This one scores 0.898." : first?.["Your ruling on the first judge"] ? "You were right to keep the first judge out. It scored 0.40, and this one scores 0.898." : "";
      return trusted ? "You let the first judge grade on 35 matches in 50. That is the mistake these checks are for." : "";
    },
    limit: "The saved judge is an older GPT-4 on one set of 100 pairs. It was not run twice in the same order, so how steady it is was not tested. The other two stops use made-up examples and say nothing about this judge.",
  },
  principal: {
    stops: [
      () => import("./stops/access").then((m) => m.default),
      () => import("./stops/servers").then((m) => m.default),
      () => import("./stops/receipts").then((m) => m.default),
    ],
    recheck: { granter: 3, holder: 3 },
    own([, , receipts], call) {
      const ruling = receipts?.["Your ruling"];
      if (!ruling) return "";
      if (call === "unproven") return ruling === "accepted it" ? "You accepted this record at the last stop. You would turn it away now." : "You turned this record away at the last stop, for the same reason.";
      return ruling === "accepted it" ? "You accepted the record at the last stop too. Compare the two names on it again." : "You turned this record away at the last stop. If it had been covered, you would have had to accept it.";
    },
    limit: "The machine, the servers and the parties are all made up. Receipts show who signed what. They do not show the terms of the grant, or what the ledger did with the record.",
  },
};

/** What the owl adds once it knows how sure the visitor was. */
export function onConfidence(right: boolean, confidence: Confidence): string {
  if (right) return ["You were not sure. The readings back you more than you backed yourself.", "You were fairly sure, and the readings agree.", "You were sure, and the readings agree."][confidence - 1]!;
  return ["You were not sure, and that was wise.", "You were fairly sure. One reading should have slowed you down.", "You were sure. A sure call against the evidence is the costly kind."][confidence - 1]!;
}
