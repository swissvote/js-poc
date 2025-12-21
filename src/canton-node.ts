// Canton Node
// Simulates a cantonal validation node in the federation

import { sha256 } from "@noble/hashes/sha256.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { BulletinBoard } from "./bulletin-board.js";
import {
  addCiphertexts,
  combineDecryptionShares,
  computeDecryptionShare,
  type ElGamalCiphertext,
} from "./elgamal.js";
import {
  isNullifierUsed,
  markNullifierUsed,
  verifyBlindedCredential,
} from "./swiyu.js";
import type {
  BlindedCredential,
  ElectionConfig,
  EncryptedBallot,
  TallyResult,
  VoteReceipt,
} from "./types.js";
import { verifyBallotProof } from "./zkproof.js";

export interface CantonNodeConfig {
  cantonCode: string;
  name: string;
  keyShare: bigint;
  shareIndex: number;
}

export class CantonNode {
  private config: CantonNodeConfig;
  private bulletinBoard: BulletinBoard | null = null;
  private currentElection: ElectionConfig | null = null;
  private receivedBallots: Map<string, EncryptedBallot> = new Map();
  private nonce: string;

  constructor(config: CantonNodeConfig) {
    this.config = config;
    this.nonce = this.generateNonce();
  }

  /**
   * Initialize node for an election
   */
  initializeElection(election: ElectionConfig): void {
    this.currentElection = election;
    this.bulletinBoard = new BulletinBoard(election.electionId);
    this.receivedBallots.clear();
    this.nonce = this.generateNonce();

    console.log(
      `[${this.config.cantonCode}] Initialized for election: ${election.title}`
    );
  }

  /**
   * Get presentation request nonce
   */
  getNonce(): string {
    return this.nonce;
  }

  /**
   * Receive and validate a ballot
   */
  async receiveBallot(
    ballot: EncryptedBallot,
    credential: BlindedCredential
  ): Promise<{ accepted: boolean; receipt?: VoteReceipt; error?: string }> {
    if (!this.currentElection || !this.bulletinBoard) {
      return { accepted: false, error: "No active election" };
    }

    // Check election timing
    const now = Date.now();
    if (now < this.currentElection.startTime) {
      return { accepted: false, error: "Election has not started" };
    }
    if (now > this.currentElection.endTime) {
      return { accepted: false, error: "Election has ended" };
    }

    // Verify credential
    if (!verifyBlindedCredential(credential, this.nonce)) {
      return { accepted: false, error: "Invalid credential" };
    }

    // Check eligibility
    if (!credential.isEligible) {
      return { accepted: false, error: "Voter not eligible" };
    }

    // Check for double voting
    if (isNullifierUsed(credential.nullifier)) {
      return { accepted: false, error: "Already voted" };
    }

    // Verify nullifier matches ballot
    if (ballot.nullifier !== credential.nullifier) {
      return { accepted: false, error: "Nullifier mismatch" };
    }

    // Verify zk-proof of ballot validity
    if (
      !verifyBallotProof(
        ballot.ciphertext,
        ballot.proof,
        this.currentElection.publicKey
      )
    ) {
      return { accepted: false, error: "Invalid ballot proof" };
    }

    // Mark nullifier as used
    markNullifierUsed(credential.nullifier);

    // Sign the ballot
    const signature = this.signBallot(ballot);

    // Store ballot
    this.receivedBallots.set(ballot.nullifier, ballot);

    // Add to bulletin board
    const receipt = this.bulletinBoard.addBallot(ballot, {
      [this.config.cantonCode]: signature,
    });

    console.log(
      `[${this.config.cantonCode}] Accepted ballot #${receipt.blockNumber}`
    );

    return { accepted: true, receipt };
  }

  /**
   * Sign a ballot
   */
  private signBallot(ballot: EncryptedBallot): string {
    const data = JSON.stringify({
      c1: ballot.ciphertext.c1,
      c2: ballot.ciphertext.c2,
      nullifier: ballot.nullifier,
      canton: this.config.cantonCode,
    });
    const hash = sha256(new TextEncoder().encode(data));
    // In production, this would use the canton's signing key
    return bytesToHex(hash);
  }

  /**
   * Generate decryption share for tallying
   */
  generateDecryptionShare(aggregateCiphertext: ElGamalCiphertext): {
    index: number;
    value: string;
  } {
    const share = computeDecryptionShare(
      aggregateCiphertext,
      this.config.keyShare
    );

    console.log(`[${this.config.cantonCode}] Generated decryption share`);

    return {
      index: this.config.shareIndex,
      value: share,
    };
  }

  /**
   * Get ballot count
   */
  getBallotCount(): number {
    return this.bulletinBoard?.getVoteCount() ?? 0;
  }

  /**
   * Get all ballots for tallying
   */
  getAllBallots(): EncryptedBallot[] {
    return this.bulletinBoard?.getAllBallots() ?? [];
  }

  /**
   * Get bulletin board state
   */
  getBulletinBoardState() {
    return this.bulletinBoard?.exportState();
  }

  /**
   * Get canton code
   */
  getCantonCode(): string {
    return this.config.cantonCode;
  }

  /**
   * Generate random nonce
   */
  private generateNonce(): string {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return bytesToHex(bytes);
  }
}

/**
 * Canton Federation - Coordinates multiple canton nodes
 */
export class CantonFederation {
  private nodes: Map<string, CantonNode> = new Map();
  private threshold: number;
  private publicKey: string;

  constructor(threshold: number, publicKey: string) {
    this.threshold = threshold;
    this.publicKey = publicKey;
  }

  /**
   * Add a canton node
   */
  addNode(node: CantonNode): void {
    this.nodes.set(node.getCantonCode(), node);
  }

  /**
   * Get a canton node
   */
  getNode(cantonCode: string): CantonNode | undefined {
    return this.nodes.get(cantonCode);
  }

  /**
   * Get all nodes
   */
  getAllNodes(): CantonNode[] {
    return Array.from(this.nodes.values());
  }

  /**
   * Initialize all nodes for an election
   */
  initializeElection(election: ElectionConfig): void {
    for (const node of this.nodes.values()) {
      node.initializeElection(election);
    }
  }

  /**
   * Submit ballot to federation (submits to all nodes)
   * In production, voter would submit to their canton's node
   */
  async submitBallot(
    ballot: EncryptedBallot,
    credential: BlindedCredential,
    targetCanton?: string
  ): Promise<{ accepted: boolean; receipt?: VoteReceipt; error?: string }> {
    // For POC, submit to first available node or specified canton
    const node = targetCanton
      ? this.nodes.get(targetCanton)
      : this.nodes.values().next().value;

    if (!node) {
      return { accepted: false, error: "No available canton node" };
    }

    return node.receiveBallot(ballot, credential);
  }

  /**
   * Tally votes across all cantons
   */
  async tallyVotes(election: ElectionConfig): Promise<TallyResult> {
    console.log("\n=== TALLYING VOTES ===\n");

    // Collect all ballots from all nodes
    const allBallots: EncryptedBallot[] = [];
    for (const node of this.nodes.values()) {
      allBallots.push(...node.getAllBallots());
    }

    console.log(`Total ballots: ${allBallots.length}`);

    if (allBallots.length === 0) {
      return {
        electionId: election.electionId,
        results: { Yes: 0, No: 0 },
        totalVotes: 0,
        proof: {
          commitment: "",
          challenge: "",
          response: "",
          publicInputs: [],
        },
        cantonSignatures: {},
      };
    }

    // Aggregate ciphertexts homomorphically
    let aggregateCiphertext = allBallots[0].ciphertext;
    for (let i = 1; i < allBallots.length; i++) {
      aggregateCiphertext = addCiphertexts(
        aggregateCiphertext,
        allBallots[i].ciphertext
      );
    }

    console.log("Aggregated ciphertexts homomorphically");

    // Collect decryption shares from threshold cantons
    const shares: { index: number; value: string }[] = [];
    const nodeArray = Array.from(this.nodes.values());

    for (let i = 0; i < this.threshold && i < nodeArray.length; i++) {
      const share = nodeArray[i].generateDecryptionShare(aggregateCiphertext);
      shares.push(share);
    }

    console.log(`Collected ${shares.length} decryption shares`);

    // Combine shares to decrypt tally
    const yesVotes = combineDecryptionShares(
      aggregateCiphertext,
      shares,
      this.threshold
    );
    const noVotes = allBallots.length - yesVotes;

    console.log(`\nResults: Yes=${yesVotes}, No=${noVotes}`);

    // Collect canton signatures on result
    const cantonSignatures: Record<string, string> = {};
    for (const node of this.nodes.values()) {
      const sig = this.signResult(node.getCantonCode(), yesVotes, noVotes);
      cantonSignatures[node.getCantonCode()] = sig;
    }

    return {
      electionId: election.electionId,
      results: { Yes: yesVotes, No: noVotes },
      totalVotes: allBallots.length,
      proof: {
        commitment: aggregateCiphertext.c1,
        challenge: aggregateCiphertext.c2,
        response: shares.map((s) => s.value).join(","),
        publicInputs: [this.publicKey, yesVotes.toString(), noVotes.toString()],
      },
      cantonSignatures,
    };
  }

  /**
   * Sign result
   */
  private signResult(canton: string, yes: number, no: number): string {
    const data = `${canton}:${yes}:${no}`;
    const hash = sha256(new TextEncoder().encode(data));
    return bytesToHex(hash);
  }
}
