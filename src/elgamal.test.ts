import { describe, expect, test } from "bun:test";
import {
  addCiphertexts,
  combineDecryptionShares,
  computeDecryptionShare,
  decrypt,
  encrypt,
  generateKeyPair,
  generateThresholdKeys,
} from "./elgamal.js";

describe("ElGamal Encryption", () => {
  test("generates valid key pair", () => {
    const keyPair = generateKeyPair();

    expect(keyPair.privateKey).toBeDefined();
    expect(keyPair.publicKey).toBeDefined();
    expect(typeof keyPair.privateKey).toBe("bigint");
    expect(keyPair.publicKey.length).toBeGreaterThan(0);
  });

  test("encrypts and decrypts vote=0 correctly", () => {
    const keyPair = generateKeyPair();
    const { ciphertext } = encrypt(0, keyPair.publicKey);

    const decrypted = decrypt(ciphertext, keyPair.privateKey);
    expect(decrypted).toBe(0);
  });

  test("encrypts and decrypts vote=1 correctly", () => {
    const keyPair = generateKeyPair();
    const { ciphertext } = encrypt(1, keyPair.publicKey);

    const decrypted = decrypt(ciphertext, keyPair.privateKey);
    expect(decrypted).toBe(1);
  });

  test("rejects invalid vote values", () => {
    const keyPair = generateKeyPair();

    expect(() => encrypt(2, keyPair.publicKey)).toThrow("Vote must be 0 or 1");
    expect(() => encrypt(-1, keyPair.publicKey)).toThrow("Vote must be 0 or 1");
  });

  test("produces different ciphertexts for same vote (randomized)", () => {
    const keyPair = generateKeyPair();
    const { ciphertext: ct1 } = encrypt(1, keyPair.publicKey);
    const { ciphertext: ct2 } = encrypt(1, keyPair.publicKey);

    // Same plaintext should produce different ciphertexts
    expect(ct1.c1).not.toBe(ct2.c1);
    expect(ct1.c2).not.toBe(ct2.c2);
  });
});

describe("Homomorphic Addition", () => {
  test("adds two encrypted zeros", () => {
    const keyPair = generateKeyPair();
    const { ciphertext: ct1 } = encrypt(0, keyPair.publicKey);
    const { ciphertext: ct2 } = encrypt(0, keyPair.publicKey);

    const sum = addCiphertexts(ct1, ct2);
    const decrypted = decrypt(sum, keyPair.privateKey);

    expect(decrypted).toBe(0);
  });

  test("adds two encrypted ones", () => {
    const keyPair = generateKeyPair();
    const { ciphertext: ct1 } = encrypt(1, keyPair.publicKey);
    const { ciphertext: ct2 } = encrypt(1, keyPair.publicKey);

    const sum = addCiphertexts(ct1, ct2);
    const decrypted = decrypt(sum, keyPair.privateKey);

    expect(decrypted).toBe(2);
  });

  test("adds mixed votes correctly", () => {
    const keyPair = generateKeyPair();
    const { ciphertext: ct0 } = encrypt(0, keyPair.publicKey);
    const { ciphertext: ct1 } = encrypt(1, keyPair.publicKey);

    const sum = addCiphertexts(ct0, ct1);
    const decrypted = decrypt(sum, keyPair.privateKey);

    expect(decrypted).toBe(1);
  });

  test("adds multiple votes correctly", () => {
    const keyPair = generateKeyPair();
    const votes = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1]; // 6 yes, 4 no

    let aggregate = encrypt(votes[0], keyPair.publicKey).ciphertext;
    for (let i = 1; i < votes.length; i++) {
      const { ciphertext } = encrypt(votes[i], keyPair.publicKey);
      aggregate = addCiphertexts(aggregate, ciphertext);
    }

    const decrypted = decrypt(aggregate, keyPair.privateKey);
    expect(decrypted).toBe(6);
  });
});

describe("Threshold Cryptography", () => {
  test("generates correct number of shares", () => {
    const { publicKey, shares } = generateThresholdKeys(3, 5);

    expect(publicKey).toBeDefined();
    expect(shares.length).toBe(5);
    shares.forEach((share, i) => {
      expect(share.index).toBe(i + 1);
      expect(typeof share.share).toBe("bigint");
    });
  });

  test("threshold must not exceed total shares", () => {
    expect(() => generateThresholdKeys(6, 5)).toThrow(
      "Threshold cannot exceed total shares"
    );
  });

  test("decrypts with exact threshold shares", () => {
    const threshold = 3;
    const total = 5;
    const { publicKey, shares } = generateThresholdKeys(threshold, total);

    // Encrypt a vote
    const { ciphertext } = encrypt(1, publicKey);

    // Generate decryption shares from first 3 participants
    const decShares = shares.slice(0, threshold).map((s) => ({
      index: s.index,
      value: computeDecryptionShare(ciphertext, s.share),
    }));

    // Combine and decrypt
    const result = combineDecryptionShares(ciphertext, decShares, threshold);
    expect(result).toBe(1);
  });

  test("decrypts with more than threshold shares", () => {
    const threshold = 2;
    const total = 5;
    const { publicKey, shares } = generateThresholdKeys(threshold, total);

    const { ciphertext } = encrypt(1, publicKey);

    // Use 3 shares (more than threshold of 2)
    const decShares = shares.slice(0, 3).map((s) => ({
      index: s.index,
      value: computeDecryptionShare(ciphertext, s.share),
    }));

    // Should still work with threshold=2
    const result = combineDecryptionShares(ciphertext, decShares, threshold);
    expect(result).toBe(1);
  });

  test("decrypts aggregate with threshold shares", () => {
    const threshold = 3;
    const total = 5;
    const { publicKey, shares } = generateThresholdKeys(threshold, total);

    // Encrypt and aggregate multiple votes
    const votes = [1, 1, 0, 1, 0]; // 3 yes
    let aggregate = encrypt(votes[0], publicKey).ciphertext;
    for (let i = 1; i < votes.length; i++) {
      const { ciphertext } = encrypt(votes[i], publicKey);
      aggregate = addCiphertexts(aggregate, ciphertext);
    }

    // Threshold decryption
    const decShares = shares.slice(0, threshold).map((s) => ({
      index: s.index,
      value: computeDecryptionShare(aggregate, s.share),
    }));

    const result = combineDecryptionShares(aggregate, decShares, threshold);
    expect(result).toBe(3);
  });

  test("different share combinations produce same result", () => {
    const threshold = 2;
    const total = 4;
    const { publicKey, shares } = generateThresholdKeys(threshold, total);

    const { ciphertext } = encrypt(1, publicKey);

    // Try shares [0, 1]
    const decShares1 = [shares[0], shares[1]].map((s) => ({
      index: s.index,
      value: computeDecryptionShare(ciphertext, s.share),
    }));
    const result1 = combineDecryptionShares(ciphertext, decShares1, threshold);

    // Try shares [2, 3]
    const decShares2 = [shares[2], shares[3]].map((s) => ({
      index: s.index,
      value: computeDecryptionShare(ciphertext, s.share),
    }));
    const result2 = combineDecryptionShares(ciphertext, decShares2, threshold);

    expect(result1).toBe(result2);
    expect(result1).toBe(1);
  });
});
