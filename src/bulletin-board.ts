// Public Bulletin Board
// Append-only ledger with Merkle tree for inclusion proofs

import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
import type {
  BulletinBoardEntry,
  EncryptedBallot,
  VoteReceipt,
} from "./types.js";

export class BulletinBoard {
  private entries: BulletinBoardEntry[] = [];
  private merkleTree: string[] = [];
  private electionId: string;

  constructor(electionId: string) {
    this.electionId = electionId;
  }

  /**
   * Add a ballot to the bulletin board
   * Returns inclusion proof
   */
  addBallot(
    ballot: EncryptedBallot,
    cantonSignatures: Record<string, string>
  ): VoteReceipt {
    const index = this.entries.length;
    const ballotHash = this.hashBallot(ballot);

    // Add to entries
    const entry: BulletinBoardEntry = {
      index,
      encryptedBallot: ballot,
      merkleRoot: "", // Updated after tree rebuild
      cantonSignatures,
      timestamp: Date.now(),
    };

    this.entries.push(entry);

    // Rebuild Merkle tree
    this.rebuildMerkleTree();

    // Update entry with new root
    entry.merkleRoot = this.getMerkleRoot();

    // Generate inclusion proof
    const inclusionProof = this.generateInclusionProof(index);

    return {
      ballotHash,
      inclusionProof,
      blockNumber: index,
      timestamp: entry.timestamp,
      cantonSignatures,
      merkleRoot: entry.merkleRoot,
    };
  }

  /**
   * Get all encrypted ballots
   */
  getAllBallots(): EncryptedBallot[] {
    return this.entries.map((e) => e.encryptedBallot);
  }

  /**
   * Get entry by index
   */
  getEntry(index: number): BulletinBoardEntry | undefined {
    return this.entries[index];
  }

  /**
   * Get total number of votes
   */
  getVoteCount(): number {
    return this.entries.length;
  }

  /**
   * Get current Merkle root
   */
  getMerkleRoot(): string {
    if (this.merkleTree.length === 0) {
      return this.hash("empty");
    }
    return this.merkleTree[this.merkleTree.length - 1];
  }

  /**
   * Verify a vote receipt
   */
  verifyReceipt(receipt: VoteReceipt): boolean {
    const entry = this.entries[receipt.blockNumber];
    if (!entry) {
      return false;
    }

    // Verify ballot hash matches
    const computedHash = this.hashBallot(entry.encryptedBallot);
    if (computedHash !== receipt.ballotHash) {
      return false;
    }

    // Verify inclusion proof against the root at time of issuance
    return this.verifyInclusionProof(
      receipt.ballotHash,
      receipt.blockNumber,
      receipt.inclusionProof,
      receipt.merkleRoot
    );
  }

  /**
   * Generate Merkle inclusion proof
   */
  private generateInclusionProof(index: number): string[] {
    const proof: string[] = [];
    const leafCount = this.entries.length;

    if (leafCount === 0) return proof;

    let currentIndex = index;
    let levelSize = leafCount;
    let levelStart = 0;

    while (levelSize > 1) {
      const siblingIndex =
        currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;

      if (siblingIndex < levelSize) {
        proof.push(this.merkleTree[levelStart + siblingIndex]);
      } else {
        // Odd number of nodes, duplicate last
        proof.push(this.merkleTree[levelStart + currentIndex]);
      }

      levelStart += levelSize;
      levelSize = Math.ceil(levelSize / 2);
      currentIndex = Math.floor(currentIndex / 2);
    }

    return proof;
  }

  /**
   * Verify Merkle inclusion proof
   */
  private verifyInclusionProof(
    leafHash: string,
    index: number,
    proof: string[],
    expectedRoot: string
  ): boolean {
    let currentHash = leafHash;
    let currentIndex = index;

    for (const siblingHash of proof) {
      if (currentIndex % 2 === 0) {
        currentHash = this.hash(currentHash + siblingHash);
      } else {
        currentHash = this.hash(siblingHash + currentHash);
      }
      currentIndex = Math.floor(currentIndex / 2);
    }

    return currentHash === expectedRoot;
  }

  /**
   * Rebuild Merkle tree from entries
   */
  private rebuildMerkleTree(): void {
    if (this.entries.length === 0) {
      this.merkleTree = [];
      return;
    }

    // Start with leaf hashes
    this.merkleTree = this.entries.map((e) =>
      this.hashBallot(e.encryptedBallot)
    );

    let levelStart = 0;
    let levelSize = this.entries.length;

    while (levelSize > 1) {
      const nextLevelSize = Math.ceil(levelSize / 2);

      for (let i = 0; i < nextLevelSize; i++) {
        const left = this.merkleTree[levelStart + i * 2];
        const right =
          i * 2 + 1 < levelSize
            ? this.merkleTree[levelStart + i * 2 + 1]
            : left;

        this.merkleTree.push(this.hash(left + right));
      }

      levelStart += levelSize;
      levelSize = nextLevelSize;
    }
  }

  /**
   * Hash a ballot
   */
  private hashBallot(ballot: EncryptedBallot): string {
    const data = JSON.stringify({
      c1: ballot.ciphertext.c1,
      c2: ballot.ciphertext.c2,
      nullifier: ballot.nullifier,
    });
    return this.hash(data);
  }

  /**
   * Generic hash function
   */
  private hash(data: string): string {
    const hash = sha256(new TextEncoder().encode(data));
    return bytesToHex(hash);
  }

  /**
   * Export board state for verification
   */
  exportState(): {
    electionId: string;
    entryCount: number;
    merkleRoot: string;
    entries: BulletinBoardEntry[];
  } {
    return {
      electionId: this.electionId,
      entryCount: this.entries.length,
      merkleRoot: this.getMerkleRoot(),
      entries: [...this.entries],
    };
  }
}
