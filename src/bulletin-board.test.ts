import { beforeEach, describe, expect, test } from "bun:test";
import { BulletinBoard } from "./bulletin-board.js";
import { encrypt, generateKeyPair } from "./elgamal.js";
import type { EncryptedBallot } from "./types.js";
import { proveBallotValidity } from "./zkproof.js";

function createMockBallot(
  publicKey: string,
  vote: number,
  nullifier: string
): EncryptedBallot {
  const { ciphertext, randomness } = encrypt(vote, publicKey);
  const proof = proveBallotValidity(ciphertext, vote, randomness, publicKey);

  return {
    ciphertext,
    proof,
    nullifier,
    timestamp: Date.now(),
  };
}

describe("Bulletin Board", () => {
  let board: BulletinBoard;
  let keyPair: { privateKey: bigint; publicKey: string };

  beforeEach(() => {
    board = new BulletinBoard("test-election");
    keyPair = generateKeyPair();
  });

  test("initializes with zero votes", () => {
    expect(board.getVoteCount()).toBe(0);
  });

  test("adds ballot and returns receipt", () => {
    const ballot = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const signatures = { ZH: "sig-zh" };

    const receipt = board.addBallot(ballot, signatures);

    expect(receipt.ballotHash).toBeDefined();
    expect(receipt.blockNumber).toBe(0);
    expect(receipt.inclusionProof).toBeDefined();
    expect(receipt.cantonSignatures).toEqual(signatures);
  });

  test("increments vote count", () => {
    const ballot1 = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const ballot2 = createMockBallot(keyPair.publicKey, 0, "nullifier-002");

    board.addBallot(ballot1, { ZH: "sig" });
    expect(board.getVoteCount()).toBe(1);

    board.addBallot(ballot2, { ZH: "sig" });
    expect(board.getVoteCount()).toBe(2);
  });

  test("assigns sequential block numbers", () => {
    const ballot1 = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const ballot2 = createMockBallot(keyPair.publicKey, 0, "nullifier-002");
    const ballot3 = createMockBallot(keyPair.publicKey, 1, "nullifier-003");

    const receipt1 = board.addBallot(ballot1, {});
    const receipt2 = board.addBallot(ballot2, {});
    const receipt3 = board.addBallot(ballot3, {});

    expect(receipt1.blockNumber).toBe(0);
    expect(receipt2.blockNumber).toBe(1);
    expect(receipt3.blockNumber).toBe(2);
  });

  test("retrieves entry by index", () => {
    const ballot = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    board.addBallot(ballot, { ZH: "sig" });

    const entry = board.getEntry(0);

    expect(entry).toBeDefined();
    expect(entry?.index).toBe(0);
    expect(entry?.encryptedBallot.nullifier).toBe("nullifier-001");
  });

  test("returns undefined for invalid index", () => {
    const entry = board.getEntry(999);
    expect(entry).toBeUndefined();
  });

  test("retrieves all ballots", () => {
    const ballot1 = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const ballot2 = createMockBallot(keyPair.publicKey, 0, "nullifier-002");

    board.addBallot(ballot1, {});
    board.addBallot(ballot2, {});

    const ballots = board.getAllBallots();

    expect(ballots.length).toBe(2);
    expect(ballots[0].nullifier).toBe("nullifier-001");
    expect(ballots[1].nullifier).toBe("nullifier-002");
  });
});

describe("Merkle Tree", () => {
  let board: BulletinBoard;
  let keyPair: { privateKey: bigint; publicKey: string };

  beforeEach(() => {
    board = new BulletinBoard("test-election");
    keyPair = generateKeyPair();
  });

  test("merkle root changes with each ballot", () => {
    const ballot1 = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const ballot2 = createMockBallot(keyPair.publicKey, 0, "nullifier-002");

    const root0 = board.getMerkleRoot();
    board.addBallot(ballot1, {});
    const root1 = board.getMerkleRoot();
    board.addBallot(ballot2, {});
    const root2 = board.getMerkleRoot();

    expect(root0).not.toBe(root1);
    expect(root1).not.toBe(root2);
  });

  test("inclusion proof is provided in receipt", () => {
    const ballot = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const receipt = board.addBallot(ballot, {});

    expect(receipt.inclusionProof).toBeDefined();
    expect(Array.isArray(receipt.inclusionProof)).toBe(true);
  });

  test("verifies valid receipt", () => {
    const ballot = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const receipt = board.addBallot(ballot, { ZH: "sig" });

    const isValid = board.verifyReceipt(receipt);
    expect(isValid).toBe(true);
  });

  test("verifies receipts for multiple ballots", () => {
    const receipts = [];

    for (let i = 0; i < 5; i++) {
      const ballot = createMockBallot(
        keyPair.publicKey,
        i % 2,
        `nullifier-${i}`
      );
      receipts.push(board.addBallot(ballot, {}));
    }

    // All receipts should still be valid
    for (const receipt of receipts) {
      expect(board.verifyReceipt(receipt)).toBe(true);
    }
  });

  test("rejects receipt with wrong block number", () => {
    const ballot = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const receipt = board.addBallot(ballot, {});

    const tamperedReceipt = { ...receipt, blockNumber: 999 };
    const isValid = board.verifyReceipt(tamperedReceipt);
    expect(isValid).toBe(false);
  });

  test("rejects receipt with tampered ballot hash", () => {
    const ballot = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const receipt = board.addBallot(ballot, {});

    const tamperedReceipt = { ...receipt, ballotHash: "tampered" };
    const isValid = board.verifyReceipt(tamperedReceipt);
    expect(isValid).toBe(false);
  });
});

describe("Bulletin Board Export", () => {
  let board: BulletinBoard;
  let keyPair: { privateKey: bigint; publicKey: string };

  beforeEach(() => {
    board = new BulletinBoard("test-election-123");
    keyPair = generateKeyPair();
  });

  test("exports state correctly", () => {
    const ballot1 = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    const ballot2 = createMockBallot(keyPair.publicKey, 0, "nullifier-002");

    board.addBallot(ballot1, { ZH: "sig1" });
    board.addBallot(ballot2, { BE: "sig2" });

    const state = board.exportState();

    expect(state.electionId).toBe("test-election-123");
    expect(state.entryCount).toBe(2);
    expect(state.merkleRoot).toBeDefined();
    expect(state.entries.length).toBe(2);
  });

  test("exported entries contain all required fields", () => {
    const ballot = createMockBallot(keyPair.publicKey, 1, "nullifier-001");
    board.addBallot(ballot, { ZH: "sig", BE: "sig2" });

    const state = board.exportState();
    const entry = state.entries[0];

    expect(entry.index).toBe(0);
    expect(entry.encryptedBallot).toBeDefined();
    expect(entry.merkleRoot).toBeDefined();
    expect(entry.cantonSignatures).toEqual({ ZH: "sig", BE: "sig2" });
    expect(entry.timestamp).toBeDefined();
  });
});
