// Published rates for the strongest model in the essay. The group sizes are arithmetic from those rates.
export const jobs = 507;
export const rates = { first: 0.6536, once: 0.9112, every: 0.2525 };
const size = (rate: number) => Math.round(jobs * rate);
export const groups = { always: size(rates.every), sometimes: size(rates.once) - size(rates.every), never: jobs - size(rates.once) };
export const firstTry = size(rates.first);
/** Jobs that passed on the first try and failed at least once in the twenty. */
export const lookedFine = firstTry - groups.always;

export type Hire = "hire" | "pass" | "again";
export const hireReply: Record<Hire, string> = {
  hire: `On day one it finished ${firstTry} of ${jobs} jobs, as promised. Then the same jobs came round again, nineteen more times.`,
  pass: `You passed on a worker that can do ${groups.always + groups.sometimes} of the ${jobs} jobs at least once. Whether it can do them every time is a question the score did not answer either way.`,
  again: "That is the question the score leaves out. The same jobs were run twenty times each, and here is what happened.",
};
export type Hand = "always" | "both" | "none";
export const handReply: Record<Hand, string> = {
  always: `Those ${groups.always} jobs came out right twenty times in twenty. It is the sound choice, and it took twenty runs to find them. After one run you would have had ${firstTry} candidates, and ${lookedFine} of them failed later.`,
  both: `You handed over ${groups.always + groups.sometimes} jobs, and ${groups.sometimes} of those go wrong at least once in twenty. A failed refund or booking can still end with a tidy record that says it is done.`,
  none: `You kept all ${jobs}. That is safe, and it also keeps the ${groups.always} that never went wrong. Twenty clean runs are good evidence, though they are no promise about the next one.`,
};
export type Cost = "redo" | "account";
export const costReply: Record<Cost, string> = {
  redo: "Then retries help you, and 91% is the fairer number. You look at every result and keep the good one.",
  account: "Then 25% is the number to read. A second try cannot take back the first refund, and nobody is looking when it goes out.",
};
