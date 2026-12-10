import { type Election, importPrivateKey, makeElection, type TallyResult, tally } from "@swissvote/protocol";

export * from "@swissvote/protocol";

// ---- Local demo trustee -------------------------------------------------------------
// In the in-browser simulation the "server" key pair is a static file. Never do this for real.

interface KeyFile {
  publicKeyString: string;
  privateKeyString: string;
}

let keyFile: Promise<KeyFile> | null = null;
const loadKeyFile = () =>
  (keyFile ??= fetch(`${import.meta.env.BASE_URL}keypair.json`).then((r) => {
    if (!r.ok) throw new Error(`keypair.json: HTTP ${r.status}`);
    return r.json() as Promise<KeyFile>;
  }));

export async function loadLocalElection(): Promise<Election> {
  const { publicKeyString } = await loadKeyFile();
  return makeElection("Federal popular vote · simulation", publicKeyString);
}

export async function localTally(ciphertexts: ArrayBuffer[]): Promise<TallyResult> {
  const { privateKeyString } = await loadKeyFile();
  return tally(await importPrivateKey(privateKeyString), ciphertexts);
}
