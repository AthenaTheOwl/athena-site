import data from "../data/receipts.json";

type Value = string | null | { [name: string]: Value };
export interface Receipt {
  receipt_id: string; action_canonical_hash: string; sender_identity: string; receiver_identity: string; timestamp: string; signature: string;
  authorization?: { authorizing_receipt_id: string; delegator_identity: string };
}
export const grant: Receipt = data.grant;
export const record: Receipt = data.record;
/** Another record that cites the same grant, sent by the agent the grant names. */
export const accepted: Receipt = data.accepted;
const signers: Record<string, string> = data.signers;

/** "did:web:example.test/agents/agent-2" as "agent-2". */
export const short = (identity: string): string => identity.split("/").at(-1)!;

/** The exact text that was signed: names in order, no spaces. Receipts hold only strings and null. */
export function canonical(value: Value): string {
  if (value === null || typeof value === "string") return JSON.stringify(value);
  return `{${Object.keys(value).sort().map((name) => `${JSON.stringify(name)}:${canonical(value[name]!)}`).join(",")}}`;
}
const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

/** Checks one signature in this browser. Null when the browser cannot check this kind. */
export async function holds(receipt: Receipt): Promise<boolean | null> {
  const { signature, ...signed } = receipt;
  try {
    const signer = await crypto.subtle.importKey("raw", bytes(signers[receipt.sender_identity]!), "Ed25519", false, ["verify"]);
    return await crypto.subtle.verify("Ed25519", signer, bytes(signature), new TextEncoder().encode(canonical(signed as unknown as Value)));
  } catch { return null; }
}

/** The same receipt with one digit of its action changed. */
export function altered(receipt: Receipt): Receipt {
  const hash = receipt.action_canonical_hash, last = hash.at(-1)!;
  return { ...receipt, action_canonical_hash: hash.slice(0, -1) + (last === "0" ? "1" : "0") };
}

/** A record may lean on a grant only when its sender is the one the grant names. */
export const coveredBy = (action: Receipt, by: Receipt): boolean =>
  action.authorization?.authorizing_receipt_id === by.receipt_id
  && action.authorization.delegator_identity === by.sender_identity
  && action.sender_identity === by.receiver_identity;
