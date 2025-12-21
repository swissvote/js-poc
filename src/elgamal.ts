// ElGamal encryption with homomorphic properties
// Using @noble/curves for elliptic curve operations

import { secp256k1 } from "@noble/curves/secp256k1";
import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";

const CURVE = secp256k1;
const G = CURVE.ProjectivePoint.BASE;
const ORDER = CURVE.CURVE.n;

export interface ElGamalKeyPair {
  privateKey: bigint;
  publicKey: string; // Hex encoded point
}

export interface ElGamalCiphertext {
  c1: string; // g^r
  c2: string; // m * h^r (or g^m * h^r for exponential ElGamal)
}

/**
 * Generate ElGamal key pair
 */
export function generateKeyPair(): ElGamalKeyPair {
  const privateKey = randomScalar();
  const publicKeyPoint = G.multiply(privateKey);
  return {
    privateKey,
    publicKey: publicKeyPoint.toHex(true),
  };
}

/**
 * Encrypt a vote (0 or 1) using exponential ElGamal
 * This allows homomorphic addition of encrypted votes
 */
export function encrypt(
  vote: number,
  publicKeyHex: string
): { ciphertext: ElGamalCiphertext; randomness: bigint } {
  if (vote !== 0 && vote !== 1) {
    throw new Error("Vote must be 0 or 1");
  }

  const h = CURVE.ProjectivePoint.fromHex(publicKeyHex);
  const r = randomScalar();

  // c1 = g^r
  const c1 = G.multiply(r);

  // c2 = g^m * h^r (exponential ElGamal for additive homomorphism)
  const gm = vote === 0 ? CURVE.ProjectivePoint.ZERO : G;
  const hr = h.multiply(r);
  const c2 = gm.add(hr);

  return {
    ciphertext: {
      c1: c1.toHex(true),
      c2: c2.toHex(true),
    },
    randomness: r,
  };
}

/**
 * Homomorphic addition of two ciphertexts
 * enc(a) * enc(b) = enc(a + b)
 */
export function addCiphertexts(
  ct1: ElGamalCiphertext,
  ct2: ElGamalCiphertext
): ElGamalCiphertext {
  const c1_1 = CURVE.ProjectivePoint.fromHex(ct1.c1);
  const c1_2 = CURVE.ProjectivePoint.fromHex(ct2.c1);
  const c2_1 = CURVE.ProjectivePoint.fromHex(ct1.c2);
  const c2_2 = CURVE.ProjectivePoint.fromHex(ct2.c2);

  const newC1 = c1_1.add(c1_2);
  const newC2 = c2_1.add(c2_2);

  return {
    c1: newC1.toHex(true),
    c2: newC2.toHex(true),
  };
}

/**
 * Decrypt ciphertext (for testing - in production this is threshold)
 */
export function decrypt(
  ciphertext: ElGamalCiphertext,
  privateKey: bigint
): number {
  const c1 = CURVE.ProjectivePoint.fromHex(ciphertext.c1);
  const c2 = CURVE.ProjectivePoint.fromHex(ciphertext.c2);

  // m = c2 - c1^x = c2 - (g^r)^x = g^m * h^r - h^r = g^m
  const c1x = c1.multiply(privateKey);
  const gm = c2.subtract(c1x);

  // Brute force discrete log for small values (vote counts)
  // In production, this would use baby-step giant-step or similar
  return discreteLog(gm, 10000);
}

/**
 * Brute force discrete log for small values
 */
function discreteLog(point: typeof G, maxValue: number): number {
  if (point.equals(CURVE.ProjectivePoint.ZERO)) {
    return 0;
  }

  let current = G;
  for (let i = 1; i <= maxValue; i++) {
    if (current.equals(point)) {
      return i;
    }
    current = current.add(G);
  }

  throw new Error(`Discrete log not found within range 0-${maxValue}`);
}

/**
 * Generate random scalar in the curve order
 */
function randomScalar(): bigint {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const scalar = BigInt("0x" + bytesToHex(bytes)) % ORDER;
  return scalar === 0n ? randomScalar() : scalar;
}

/**
 * Hash to scalar (for challenges, etc.)
 */
export function hashToScalar(...inputs: string[]): bigint {
  const combined = inputs.join("|");
  const hash = sha256(new TextEncoder().encode(combined));
  return BigInt("0x" + bytesToHex(hash)) % ORDER;
}

/**
 * Threshold key generation (simplified - Shamir's secret sharing)
 */
export function generateThresholdKeys(
  threshold: number,
  totalShares: number
): {
  publicKey: string;
  shares: { index: number; share: bigint }[];
} {
  if (threshold > totalShares) {
    throw new Error("Threshold cannot exceed total shares");
  }

  // Generate random polynomial coefficients
  const coefficients: bigint[] = [];
  for (let i = 0; i < threshold; i++) {
    coefficients.push(randomScalar());
  }

  // The secret is coefficients[0]
  const secret = coefficients[0];
  const publicKey = G.multiply(secret).toHex(true);

  // Generate shares using polynomial evaluation
  const shares: { index: number; share: bigint }[] = [];
  for (let i = 1; i <= totalShares; i++) {
    let share = 0n;
    for (let j = 0; j < threshold; j++) {
      share = (share + coefficients[j] * BigInt(i) ** BigInt(j)) % ORDER;
    }
    shares.push({ index: i, share });
  }

  return { publicKey, shares };
}

/**
 * Threshold decryption share
 */
export function computeDecryptionShare(
  ciphertext: ElGamalCiphertext,
  share: bigint
): string {
  const c1 = CURVE.ProjectivePoint.fromHex(ciphertext.c1);
  const decShare = c1.multiply(share);
  return decShare.toHex(true);
}

/**
 * Combine decryption shares (simplified Lagrange interpolation)
 */
export function combineDecryptionShares(
  ciphertext: ElGamalCiphertext,
  shares: { index: number; value: string }[],
  threshold: number
): number {
  const c2 = CURVE.ProjectivePoint.fromHex(ciphertext.c2);

  // Lagrange interpolation to reconstruct c1^secret
  let combined = CURVE.ProjectivePoint.ZERO;

  for (let i = 0; i < threshold; i++) {
    const { index: xi, value } = shares[i];
    let coeff = 1n;

    for (let j = 0; j < threshold; j++) {
      if (i !== j) {
        const xj = shares[j].index;
        // Lagrange coefficient: product of xj / (xj - xi)
        const num = BigInt(xj);
        const den = BigInt(xj - xi);
        const denInv = modInverse(den, ORDER);
        coeff = (coeff * num * denInv) % ORDER;
      }
    }

    const sharePoint = CURVE.ProjectivePoint.fromHex(value);
    const weighted = sharePoint.multiply(coeff);
    combined = combined.add(weighted);
  }

  // gm = c2 - combined
  const gm = c2.subtract(combined);
  return discreteLog(gm, 10000);
}

/**
 * Modular inverse using extended Euclidean algorithm
 */
function modInverse(a: bigint, m: bigint): bigint {
  a = ((a % m) + m) % m;
  let [old_r, r] = [a, m];
  let [old_s, s] = [1n, 0n];

  while (r !== 0n) {
    const q = old_r / r;
    [old_r, r] = [r, old_r - q * r];
    [old_s, s] = [s, old_s - q * s];
  }

  return ((old_s % m) + m) % m;
}

export { CURVE, G, ORDER, randomScalar };
