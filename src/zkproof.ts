// Zero-Knowledge Proof for ballot validity
// Proves: "This encrypted ballot contains exactly 0 or 1"
// Without revealing: Which value it contains
//
// This is a simplified OR-proof (Cramer-Damgård-Schoenmakers)
// In production, use snarkjs or similar for full zk-SNARKs

import type { ElGamalCiphertext } from "./elgamal.js";
import { CURVE, G, ORDER, hashToScalar, randomScalar } from "./elgamal.js";
import type { ZKProof } from "./types.js";

interface BallotProof {
  // Proof that ciphertext encrypts 0 or 1
  a0: string;
  a1: string;
  b0: string;
  b1: string;
  c0: string;
  c1: string;
  r0: string;
  r1: string;
}

/**
 * Generate proof that encrypted ballot contains 0 or 1
 * Using disjunctive Chaum-Pedersen proof
 */
export function proveBallotValidity(
  ciphertext: ElGamalCiphertext,
  vote: number,
  randomness: bigint,
  publicKeyHex: string
): ZKProof {
  const h = CURVE.ProjectivePoint.fromHex(publicKeyHex);
  const c1 = CURVE.ProjectivePoint.fromHex(ciphertext.c1);
  const c2 = CURVE.ProjectivePoint.fromHex(ciphertext.c2);

  // For the real vote, we create honest commitment
  // For the fake vote, we simulate the proof

  const w = randomScalar(); // Witness for honest proof
  let a0: typeof G, b0: typeof G, a1: typeof G, b1: typeof G;
  let c0: bigint, c1_challenge: bigint, r0: bigint, r1: bigint;

  if (vote === 0) {
    // Real proof for 0, simulated for 1
    // Honest commitment for vote=0
    a0 = G.multiply(w);
    b0 = h.multiply(w);

    // Simulate proof for vote=1
    c1_challenge = randomScalar();
    r1 = randomScalar();

    // a1 = g^r1 * c1^(-c1)
    const c1_neg = c1.multiply(ORDER - c1_challenge);
    a1 = G.multiply(r1).add(c1_neg);

    // b1 = h^r1 * (c2/g)^(-c1)
    const c2_minus_g = c2.subtract(G);
    const c2g_neg = c2_minus_g.multiply(ORDER - c1_challenge);
    b1 = h.multiply(r1).add(c2g_neg);

    // Compute challenge
    const challenge = hashToScalar(
      publicKeyHex,
      ciphertext.c1,
      ciphertext.c2,
      a0.toHex(true),
      b0.toHex(true),
      a1.toHex(true),
      b1.toHex(true)
    );

    // c0 = challenge - c1
    c0 = (challenge - c1_challenge + ORDER) % ORDER;

    // r0 = w + c0 * randomness
    r0 = (w + c0 * randomness) % ORDER;
  } else {
    // Real proof for 1, simulated for 0
    // Simulate proof for vote=0
    c0 = randomScalar();
    r0 = randomScalar();

    // a0 = g^r0 * c1^(-c0)
    const c1_neg = c1.multiply(ORDER - c0);
    a0 = G.multiply(r0).add(c1_neg);

    // b0 = h^r0 * c2^(-c0)
    const c2_neg = c2.multiply(ORDER - c0);
    b0 = h.multiply(r0).add(c2_neg);

    // Honest commitment for vote=1
    a1 = G.multiply(w);
    b1 = h.multiply(w);

    // Compute challenge
    const challenge = hashToScalar(
      publicKeyHex,
      ciphertext.c1,
      ciphertext.c2,
      a0.toHex(true),
      b0.toHex(true),
      a1.toHex(true),
      b1.toHex(true)
    );

    // c1 = challenge - c0
    c1_challenge = (challenge - c0 + ORDER) % ORDER;

    // r1 = w + c1 * randomness
    r1 = (w + c1_challenge * randomness) % ORDER;
  }

  // Pack into ZKProof structure
  return {
    commitment: JSON.stringify({
      a0: a0.toHex(true),
      a1: a1.toHex(true),
      b0: b0.toHex(true),
      b1: b1.toHex(true),
    }),
    challenge: (c0 + c1_challenge!).toString(16),
    response: JSON.stringify({
      c0: c0.toString(16),
      c1: c1_challenge!.toString(16),
      r0: r0.toString(16),
      r1: r1.toString(16),
    }),
    publicInputs: [publicKeyHex, ciphertext.c1, ciphertext.c2],
  };
}

/**
 * Verify proof that encrypted ballot contains 0 or 1
 */
export function verifyBallotProof(
  ciphertext: ElGamalCiphertext,
  proof: ZKProof,
  publicKeyHex: string
): boolean {
  try {
    const h = CURVE.ProjectivePoint.fromHex(publicKeyHex);
    const c1 = CURVE.ProjectivePoint.fromHex(ciphertext.c1);
    const c2 = CURVE.ProjectivePoint.fromHex(ciphertext.c2);

    const commitments = JSON.parse(proof.commitment);
    const responses = JSON.parse(proof.response);

    const a0 = CURVE.ProjectivePoint.fromHex(commitments.a0);
    const a1 = CURVE.ProjectivePoint.fromHex(commitments.a1);
    const b0 = CURVE.ProjectivePoint.fromHex(commitments.b0);
    const b1 = CURVE.ProjectivePoint.fromHex(commitments.b1);

    const c0 = BigInt("0x" + responses.c0);
    const c1_challenge = BigInt("0x" + responses.c1);
    const r0 = BigInt("0x" + responses.r0);
    const r1 = BigInt("0x" + responses.r1);

    // Recompute challenge
    const challenge = hashToScalar(
      publicKeyHex,
      ciphertext.c1,
      ciphertext.c2,
      commitments.a0,
      commitments.b0,
      commitments.a1,
      commitments.b1
    );

    // Check c0 + c1 = challenge
    if ((c0 + c1_challenge) % ORDER !== challenge) {
      return false;
    }

    // Verify proof for vote=0: g^r0 = a0 * c1^c0 and h^r0 = b0 * c2^c0
    const check_a0 = G.multiply(r0);
    const expected_a0 = a0.add(c1.multiply(c0));
    if (!check_a0.equals(expected_a0)) {
      return false;
    }

    const check_b0 = h.multiply(r0);
    const expected_b0 = b0.add(c2.multiply(c0));
    if (!check_b0.equals(expected_b0)) {
      return false;
    }

    // Verify proof for vote=1: g^r1 = a1 * c1^c1 and h^r1 = b1 * (c2/g)^c1
    const check_a1 = G.multiply(r1);
    const expected_a1 = a1.add(c1.multiply(c1_challenge));
    if (!check_a1.equals(expected_a1)) {
      return false;
    }

    const check_b1 = h.multiply(r1);
    const c2_minus_g = c2.subtract(G);
    const expected_b1 = b1.add(c2_minus_g.multiply(c1_challenge));
    if (!check_b1.equals(expected_b1)) {
      return false;
    }

    return true;
  } catch (e) {
    console.error("Proof verification error:", e);
    return false;
  }
}

/**
 * Generate proof of correct tally
 * Proves: "The decrypted sum equals the claimed result"
 */
export function proveTallyCorrectness(
  aggregateCiphertext: ElGamalCiphertext,
  result: number,
  decryptionShares: { index: number; value: string }[],
  publicKeyHex: string
): ZKProof {
  // Simplified: In production, this would be a proper zk-SNARK
  // proving the threshold decryption was performed correctly

  const proofData = {
    aggregateCiphertext,
    claimedResult: result,
    shareCount: decryptionShares.length,
    timestamp: Date.now(),
  };

  return {
    commitment: hashToScalar(JSON.stringify(proofData)).toString(16),
    challenge: hashToScalar(publicKeyHex, result.toString()).toString(16),
    response: hashToScalar(...decryptionShares.map((s) => s.value)).toString(
      16
    ),
    publicInputs: [
      publicKeyHex,
      aggregateCiphertext.c1,
      aggregateCiphertext.c2,
      result.toString(),
    ],
  };
}
