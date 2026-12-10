import { type Election, makeElection, type TallyResult, tally } from "@swissvote/protocol";

export * from "@swissvote/protocol";

// ---- Local demo trustee -------------------------------------------------------------
// In the in-browser simulation the election key pair is a static file. Never do this for real.

interface KeyFile {
  publicKey: string;
  secretKey: string;
}

let keyFile: Promise<KeyFile> | null = null;
const loadKeyFile = () =>
  (keyFile ??= fetch(`${import.meta.env.BASE_URL}keypair.json`).then((r) => {
    if (!r.ok) throw new Error(`keypair.json: HTTP ${r.status}`);
    return r.json() as Promise<KeyFile>;
  }));

export async function loadLocalElection(): Promise<Election> {
  const { publicKey } = await loadKeyFile();
  return makeElection("Federal popular vote · simulation", publicKey);
}

export async function localTally(ciphertexts: string[]): Promise<TallyResult> {
  const { secretKey } = await loadKeyFile();
  return tally(secretKey, ciphertexts);
}
