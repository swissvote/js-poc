/**
 * The ballot protocol in the browser: `crates/protocol` (Rust) compiled to WebAssembly, so the browser seals
 * ballots with the same code the server tallies with. Build it with `bun run wasm` from the repo root.
 *
 * Exponential ElGamal over ristretto255: a ballot holds one ciphertext per option (1 for the choice, 0
 * otherwise); the trustee adds them up and decrypts one total per option.
 */
import init, * as wasm from "../pkg/swissvote_protocol.js";

export const ALGORITHM = "ElGamal · ristretto255 · SHA-256";

export const OPTIONS = [
  { id: "A", label: "Option A", hint: "Proposal as submitted" },
  { id: "B", label: "Option B", hint: "Counter-proposal" },
  { id: "C", label: "Option C", hint: "Abstain from both" },
] as const;

export type OptionId = (typeof OPTIONS)[number]["id"];

let loading: Promise<unknown> | null = null;

/** Loads the WebAssembly module once. In the browser it is fetched next to the bundle; tests pass the bytes. */
export function ready(source?: BufferSource): Promise<unknown> {
  return (loading ??= init(source ? { module_or_path: source } : undefined));
}

export interface Election {
  title: string;
  key: wasm.ElectionKey;
  publicKeyString: string;
  /** Computed locally from the key: compare it with the one the election authority publishes. */
  fingerprint: string;
}

export interface Ballot {
  /** SHA-256 commitment of the voter id: the only identity the server ever sees. */
  voterHash: string;
  /** Base64 sealed ballot. */
  ciphertext: string;
  castAt: number;
}

export interface TallyResult {
  /** Votes per option. Typed as partial to match the server's generated type: read with `?? 0`. */
  tally: Partial<Record<string, number>>;
  n: number;
  /** Ballots that did not parse or did not encrypt exactly one vote. */
  invalid: number;
  /** Milliseconds spent adding up and decrypting. */
  dt: number;
}

export async function makeElection(title: string, publicKeyString: string): Promise<Election> {
  await ready();
  const key = new wasm.ElectionKey(publicKeyString.trim());
  return { title, key, publicKeyString: key.toBase64(), fingerprint: key.fingerprint() };
}

export async function voterHash(voterId: string): Promise<string> {
  await ready();
  return wasm.voterHash(voterId);
}

/** Client side: commit to the voter id, encrypt the choice under the election key. */
export async function sealBallot(election: Pick<Election, "key">, voterId: string, choice: string): Promise<Ballot> {
  await ready();
  return { voterHash: wasm.voterHash(voterId), ciphertext: election.key.seal(choice), castAt: Date.now() };
}

/** Trustee side: add up the ballots and decrypt the totals. */
export async function tally(secretKey: string, ciphertexts: string[]): Promise<TallyResult> {
  await ready();
  const t0 = performance.now();
  const result = wasm.tally(secretKey, ciphertexts) as Omit<TallyResult, "dt">;
  return { ...result, dt: Math.round((performance.now() - t0) * 10) / 10 };
}

export async function receipt(ciphertext: string): Promise<string> {
  await ready();
  return wasm.receipt(ciphertext);
}

export async function generateKeyPair(): Promise<{ publicKey: string; secretKey: string }> {
  await ready();
  return wasm.generateKeyPair();
}

export function truncateMiddle(str: string, chars = 6): string {
  if (str.length <= chars * 2 + 1) return str;
  return `${str.slice(0, chars)}…${str.slice(-chars)}`;
}

/** Pronounceable random id (consonant/vowel), drawn from a CSPRNG. */
export function friendlyId(length = 10): string {
  const consonants = "bcdfghjklmnprstvz";
  const vowels = "aeiou";
  const rnd = globalThis.crypto.getRandomValues(new Uint32Array(length));
  return Array.from(rnd, (r, i) => {
    const set = i % 2 === 0 ? consonants : vowels;
    return set[r % set.length];
  }).join("");
}
