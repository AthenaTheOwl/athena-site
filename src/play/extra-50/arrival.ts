// SPDX-License-Identifier: MIT
import { hasSave, openState } from "../state";

export const answerSeen = "athena.extra50.read";

// The regular shell records adopted pages on astro:after-swap. A receipt
// instead opens a standalone document. Only count an actual arrival, never
// the click, a cancelled navigation, a reload or an unsigned reading visit.
export function receiveCaseFile() {
  const section = document.getElementById("case-extra-50");
  if (!section || !section.getClientRects().length) return;
  const match = /^#case-extra-50-(keep|cut)$/.exec(location.hash);
  if (match && !window.__play && hasSave()) {
    const state = openState();
    const {log} = state.read();
    const signed = log.some(e => e.k === "call.made" && e.subject === "machine:extra-50"
      && e.call === match[1] && e.confidence !== undefined);
    if (signed && !log.some(e => e.k === "door.opened" && e.door === "17")) {
      state.record("page", { k:"door.opened", door:"17" });
    }
  }
  // The plain case file gives away the answer too. Never upgrade a peek
  // into a new forecast. Signed receipts still take precedence at startup.
  try { sessionStorage.setItem(answerSeen,"1"); } catch { /* storage blocked */ }
}
