// SPDX-License-Identifier: MIT
import type { Confidence, DialogueSpec, Stage } from "../contracts";

/** A closed prompt, including closing the confidence question, records nothing. */
export async function askCall(stage: Pick<Stage, "ask">, spec: DialogueSpec): Promise<{ choice: string; confidence: Confidence } | null> {
  const { choice, confidence } = await stage.ask({ ...spec, confidence: true });
  if (!choice || !spec.choices?.some(({ id }) => id === choice)) return null;
  if (confidence !== 1 && confidence !== 2 && confidence !== 3) return null;
  return { choice, confidence };
}
