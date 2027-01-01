// SPDX-License-Identifier: MIT
import { expect, test, vi } from "vitest";
import type { DialogueResult } from "../contracts";
import { askCall } from "./askCall";

const spec = { speaker: "Guide", text: "Choose", choices: [{ id: "a", label: "A" }] };

test("the call prompt requests both answers and accepts only a confirmed choice", async () => {
  const result: DialogueResult = { choice: "a", confidence: 2 };
  const ask = vi.fn(async () => result);
  expect(await askCall({ ask }, spec)).toEqual(result);
  expect(ask).toHaveBeenCalledWith({ ...spec, confidence: true });
});

test.each<DialogueResult>([{ choice: null }, { choice: "a" }, { choice: "other", confidence: 3 }])(
  "cancellation, missing confidence and unknown choices yield no call (%o)", async (result) => {
    expect(await askCall({ ask: async () => result }, spec)).toBeNull();
  },
);
