// SPDX-License-Identifier: MIT
import { z } from "zod";
export const moves = {
  seats: "Change seats",
  costs: "Find the unpaid part",
  later: "Carry the aftermath forward",
};

const title = z.string().trim().min(1).max(140).regex(/^[^<>|\p{Cc}\p{Cf}\u2014]+$/u);
export const publicEntry = z.strictObject({
  move: z.enum(["seats", "costs", "later"]),
  title,
  url: z.url({ protocol: /^https$/ }).refine(value => {
    const url = new URL(value);
    return !url.username && !url.password && !url.search && !url.hash && url.href === value;
  }),
});

export const reading = z.array(publicEntry).refine(rows =>
  new Set(rows.map(row => row.title.toLowerCase())).size === rows.length
);
