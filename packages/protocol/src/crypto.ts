/**
 * Thin, typed wrappers around WebCrypto for the ballot protocol:
 * RSA-OAEP (2048-bit, SHA-256) for ballot encryption, SHA-256 for voter-id commitments.
 */
const subtle = () => globalThis.crypto.subtle;

const RSA = { name: "RSA-OAEP", hash: "SHA-256" } as const;

export const ALGORITHM = "RSA-OAEP · 2048 · SHA-256";

export function bytesToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function base64ToBytes(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");

/** Accepts either raw base64 SPKI or a PEM-armoured public key. */
export const stripPem = (key: string) => key.replace(/-----(BEGIN|END) PUBLIC KEY-----/g, "").replace(/\s/g, "");

export async function generateKeyPair(): Promise<CryptoKeyPair> {
  return subtle().generateKey({ ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, [
    "encrypt",
    "decrypt",
  ]);
}

export async function importPublicKey(key: string): Promise<CryptoKey> {
  return subtle().importKey("spki", base64ToBytes(stripPem(key)), RSA, true, ["encrypt"]);
}

export async function importPrivateKey(key: string): Promise<CryptoKey> {
  return subtle().importKey("pkcs8", base64ToBytes(key), RSA, true, ["decrypt"]);
}

export async function exportPublicKey(key: CryptoKey): Promise<string> {
  return bytesToBase64(await subtle().exportKey("spki", key));
}

export async function encrypt(publicKey: CryptoKey, message: string): Promise<ArrayBuffer> {
  return subtle().encrypt({ name: "RSA-OAEP" }, publicKey, new TextEncoder().encode(message));
}

export async function decrypt(privateKey: CryptoKey, ciphertext: ArrayBuffer): Promise<string> {
  return new TextDecoder().decode(await subtle().decrypt({ name: "RSA-OAEP" }, privateKey, ciphertext));
}

export async function sha256(input: string | ArrayBuffer): Promise<string> {
  const data = typeof input === "string" ? new TextEncoder().encode(input) : input;
  return toHex(await subtle().digest("SHA-256", data));
}

/** Short, human-checkable fingerprint of a public key: SHA-256(SPKI), grouped. */
export async function fingerprint(publicKeyBase64: string): Promise<string> {
  const hex = await sha256(base64ToBytes(stripPem(publicKeyBase64)));
  return hex.slice(0, 32).match(/.{4}/g)!.join(" ").toUpperCase();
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

/** HMAC-SHA256(secret, message) as hex. */
export async function hmacSha256(secret: CryptoKey, message: string): Promise<string> {
  return toHex(await subtle().sign("HMAC", secret, new TextEncoder().encode(message)));
}

export async function generateHmacKey(): Promise<CryptoKey> {
  return subtle().generateKey({ name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}
