// SPDX-License-Identifier: MIT
// Additional worlds need their own evidence and release review.
// Only local development, the explicit preview build and tests may include them.
export const sample = import.meta.env.DEV || import.meta.env.MODE === "test";
export const previewWorlds = sample || import.meta.env.MODE === "preview";
