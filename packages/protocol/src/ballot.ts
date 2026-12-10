import type { TallyResult } from "./contract";
import * as C from "./crypto";

export const OPTIONS = [
  { id: "A", label: "Option A", hint: "Proposal as submitted" },
  { id: "B", label: "Option B", hint: "Counter-proposal" },
  { id: "C", label: "Option C", hint: "Abstain from both" },
] as const;

export type OptionId = (typeof OPTIONS)[number]["id"];

export interface Election {
  title: string;
  publicKey: CryptoKey;
  publicKeyString: string;
  fingerprint: string;
}

export interface Ballot {
  /** SHA-256 commitment of the voter id: the only identity the server ever sees. */
  voterHash: string;
  ciphertext: ArrayBuffer;
  castAt: number;
}

export async function makeElection(title: string, publicKeyString: string): Promise<Election> {
  const clean = C.stripPem(publicKeyString);
  const [publicKey, fingerprint] = await Promise.all([C.importPublicKey(clean), C.fingerprint(clean)]);
  return { title, publicKey, publicKeyString: clean, fingerprint };
}

/** Client side: commit to the voter id, encrypt the choice under the election key. */
export async function sealBallot(
  election: Pick<Election, "publicKey">,
  voterId: string,
  choice: string,
): Promise<Ballot> {
  const [voterHash, ciphertext] = await Promise.all([C.sha256(voterId.trim()), C.encrypt(election.publicKey, choice)]);
  return { voterHash, ciphertext, castAt: Date.now() };
}

const VALID = new Set<string>(OPTIONS.map((o) => o.id));

/** Trustee side: decrypt every ballot and count. Undecryptable or unknown choices count as invalid. */
export async function tally(privateKey: CryptoKey, ciphertexts: ArrayBuffer[]): Promise<TallyResult> {
  const t0 = performance.now();
  const votes = await Promise.all(ciphertexts.map((c) => C.decrypt(privateKey, c).catch(() => null)));
  const counts: Record<string, number> = Object.fromEntries(OPTIONS.map((o) => [o.id, 0]));
  let invalid = 0;
  for (const v of votes) {
    if (v !== null && VALID.has(v)) counts[v]++;
    else invalid++;
  }
  return { tally: counts, n: votes.length, invalid, dt: Math.round(performance.now() - t0) };
}
