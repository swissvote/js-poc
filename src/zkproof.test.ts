import { describe, expect, test } from "bun:test";
import { encrypt, generateKeyPair } from "./elgamal.js";
import { proveBallotValidity, verifyBallotProof } from "./zkproof.js";

describe("Zero-Knowledge Ballot Proofs", () => {
  test("valid proof for vote=0", () => {
    const keyPair = generateKeyPair();
    const { ciphertext, randomness } = encrypt(0, keyPair.publicKey);

    const proof = proveBallotValidity(
      ciphertext,
      0,
      randomness,
      keyPair.publicKey
    );

    expect(proof.commitment).toBeDefined();
    expect(proof.challenge).toBeDefined();
    expect(proof.response).toBeDefined();
    expect(proof.publicInputs.length).toBe(3);
  });

  test("valid proof for vote=1", () => {
    const keyPair = generateKeyPair();
    const { ciphertext, randomness } = encrypt(1, keyPair.publicKey);

    const proof = proveBallotValidity(
      ciphertext,
      1,
      randomness,
      keyPair.publicKey
    );

    expect(proof.commitment).toBeDefined();
    expect(proof.challenge).toBeDefined();
    expect(proof.response).toBeDefined();
  });

  test("verifies valid proof for vote=0", () => {
    const keyPair = generateKeyPair();
    const { ciphertext, randomness } = encrypt(0, keyPair.publicKey);

    const proof = proveBallotValidity(
      ciphertext,
      0,
      randomness,
      keyPair.publicKey
    );

    const isValid = verifyBallotProof(ciphertext, proof, keyPair.publicKey);
    expect(isValid).toBe(true);
  });

  test("verifies valid proof for vote=1", () => {
    const keyPair = generateKeyPair();
    const { ciphertext, randomness } = encrypt(1, keyPair.publicKey);

    const proof = proveBallotValidity(
      ciphertext,
      1,
      randomness,
      keyPair.publicKey
    );

    const isValid = verifyBallotProof(ciphertext, proof, keyPair.publicKey);
    expect(isValid).toBe(true);
  });

  test("rejects proof with wrong public key", () => {
    const keyPair1 = generateKeyPair();
    const keyPair2 = generateKeyPair();
    const { ciphertext, randomness } = encrypt(1, keyPair1.publicKey);

    const proof = proveBallotValidity(
      ciphertext,
      1,
      randomness,
      keyPair1.publicKey
    );

    // Verify with different public key
    const isValid = verifyBallotProof(ciphertext, proof, keyPair2.publicKey);
    expect(isValid).toBe(false);
  });

  test("rejects proof with tampered commitment", () => {
    const keyPair = generateKeyPair();
    const { ciphertext, randomness } = encrypt(1, keyPair.publicKey);

    const proof = proveBallotValidity(
      ciphertext,
      1,
      randomness,
      keyPair.publicKey
    );

    // Tamper with commitment
    const tamperedProof = {
      ...proof,
      commitment:
        '{"a0":"02invalid","a1":"02invalid","b0":"02invalid","b1":"02invalid"}',
    };

    const isValid = verifyBallotProof(
      ciphertext,
      tamperedProof,
      keyPair.publicKey
    );
    expect(isValid).toBe(false);
  });

  test("rejects proof with tampered ciphertext", () => {
    const keyPair = generateKeyPair();
    const { ciphertext, randomness } = encrypt(1, keyPair.publicKey);

    const proof = proveBallotValidity(
      ciphertext,
      1,
      randomness,
      keyPair.publicKey
    );

    // Create different ciphertext
    const { ciphertext: otherCiphertext } = encrypt(0, keyPair.publicKey);

    // Proof should fail for different ciphertext
    const isValid = verifyBallotProof(
      otherCiphertext,
      proof,
      keyPair.publicKey
    );
    expect(isValid).toBe(false);
  });

  test("proof does not reveal vote value", () => {
    const keyPair = generateKeyPair();

    const { ciphertext: ct0, randomness: r0 } = encrypt(0, keyPair.publicKey);
    const { ciphertext: ct1, randomness: r1 } = encrypt(1, keyPair.publicKey);

    const proof0 = proveBallotValidity(ct0, 0, r0, keyPair.publicKey);
    const proof1 = proveBallotValidity(ct1, 1, r1, keyPair.publicKey);

    // Both proofs should have similar structure
    expect(typeof proof0.commitment).toBe(typeof proof1.commitment);
    expect(typeof proof0.challenge).toBe(typeof proof1.challenge);
    expect(typeof proof0.response).toBe(typeof proof1.response);

    // Both should verify
    expect(verifyBallotProof(ct0, proof0, keyPair.publicKey)).toBe(true);
    expect(verifyBallotProof(ct1, proof1, keyPair.publicKey)).toBe(true);
  });

  test("multiple proofs for same vote are different (randomized)", () => {
    const keyPair = generateKeyPair();
    const { ciphertext, randomness } = encrypt(1, keyPair.publicKey);

    const proof1 = proveBallotValidity(
      ciphertext,
      1,
      randomness,
      keyPair.publicKey
    );
    const proof2 = proveBallotValidity(
      ciphertext,
      1,
      randomness,
      keyPair.publicKey
    );

    // Proofs should be different due to randomization
    expect(proof1.commitment).not.toBe(proof2.commitment);

    // But both should verify
    expect(verifyBallotProof(ciphertext, proof1, keyPair.publicKey)).toBe(true);
    expect(verifyBallotProof(ciphertext, proof2, keyPair.publicKey)).toBe(true);
  });
});
