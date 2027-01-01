// GE Vernova figures in the 22 September 2026 loop record. The groups can differ.
export const shipped = 3;
export const signed = 20;

export const readings = {
  signed: {
    label: "20 GW",
    reply: "Your figure came from the sales desk. A reservation can put a turbine on the factory calendar well before it ships.",
  },
  difference: {
    label: "17 GW",
    reply: "You subtracted shipments from orders and reservations. A turbine shipped this quarter could have been ordered years ago. That subtraction cannot recover a shipping total.",
  },
  shipped: {
    label: "3 GW",
    reply: "You picked the dispatch figure. It counts turbines that left the factory.",
  },
};

export const statements = {
  service: {
    label: "3 GW began supplying customers.",
    reply: "You put every shipped turbine into service. The record stops at shipment. Installation and connection could still be ahead.",
  },
  delay: {
    label: "17 GW of this quarter's orders were late.",
    reply: "You called the difference a delay. To count late orders you would need promised dates and shipment records for the same machines.",
  },
  open: {
    label: "The amount that started supplying customers is unknown.",
    reply: "You left the operating figure open. The next record to ask for is a commissioning date and a meter reading for each plant.",
  },
};

export function readingReply(pick: keyof typeof readings) {
  return readings[pick].reply + ` GE Vernova signed ${signed} GW in orders and reservations and shipped ${shipped} GW of turbines. The two totals need not cover the same machines.`;
}
