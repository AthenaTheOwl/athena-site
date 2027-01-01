import grid from "../../worlds/deck/data/grid.json";

// ERCOT reports each approved load's own peak, which may occur at a different hour.
function reading(month: string) {
  const row = grid.months.find(item => item.month === month);
  if (!row) throw new Error(`Missing ERCOT reading for ${month}`);
  return row;
}
export const october = reading("2026-10");
export const november = reading("2026-11");
export const change = november.drawn - october.drawn;
export const gap = november.approved - november.drawn;
export const mw = (n: number) => n.toLocaleString("en-US") + " MW";

export const entries = {
  approval: {
    label: mw(november.approved),
    reply: "You took the approval column. It records permission to take power. The meters kept a separate record.",
  },
  prior: {
    label: mw(october.drawn),
    reply: "Your number matches October. The approvals stayed the same across the two reports, but the meters moved.",
  },
  peaks: {
    label: mw(november.drawn),
    reply: "You used the November meter column. Each customer contributes the most it drew at any one time that month.",
  },
};

export const claims = {
  coincident: {
    label: "All the customers drew that much at once.",
    reply: "You put every peak at the same hour. One factory could peak at noon and another after dark. You need readings for the same interval to add them that way.",
  },
  household: {
    label: "The gap is capacity that households have to pay for.",
    reply: "You assigned the gap to households. To trace a bill you need the tariff, the customer's agreement and the costs the utility actually incurred.",
  },
  limit: {
    label: "The total puts a ceiling on what they could have drawn together.",
    reply: "You kept the peaks separate. At any one moment each customer can draw at most its own peak, so together they cannot exceed the sum.",
  },
};
