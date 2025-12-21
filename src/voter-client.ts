// Voter Client
// Handles ballot creation, encryption, and proof generation

import { encrypt } from "./elgamal.js";
import { createPresentationRequest, presentCredential } from "./swiyu.js";
import type {
  BlindedCredential,
  ElectionConfig,
  EncryptedBallot,
  VoteReceipt,
} from "./types.js";
import { proveBallotValidity } from "./zkproof.js";

export interface VoterSession {
  voterId: string;
  election: ElectionConfig;
  credential: BlindedCredential | null;
  receipt: VoteReceipt | null;
}

export class VoterClient {
  private session: VoterSession | null = null;

  /**
   * Start a voting session
   */
  startSession(voterId: string, election: ElectionConfig): void {
    this.session = {
      voterId,
      election,
      credential: null,
      receipt: null,
    };

    console.log(`\n[Voter] Started session for election: ${election.title}`);
  }

  /**
   * Authenticate with swiyu
   */
  authenticate(nonce: string): BlindedCredential | null {
    if (!this.session) {
      console.error("[Voter] No active session");
      return null;
    }

    // Create presentation request
    const request = createPresentationRequest(
      "SwissVote",
      this.session.election.electionId
    );
    request.nonce = nonce; // Use canton's nonce

    console.log("[Voter] Presenting swiyu credential...");

    // Present credential with selective disclosure
    const credential = presentCredential(
      this.session.voterId,
      request,
      this.session.election.electionId
    );

    if (!credential) {
      console.error("[Voter] Authentication failed");
      return null;
    }

    this.session.credential = credential;
    console.log("[Voter] Authentication successful");
    console.log(`[Voter] Nullifier: ${credential.nullifier.slice(0, 16)}...`);

    return credential;
  }

  /**
   * Cast a vote
   */
  castVote(choice: number): EncryptedBallot | null {
    if (!this.session) {
      console.error("[Voter] No active session");
      return null;
    }

    if (!this.session.credential) {
      console.error("[Voter] Not authenticated");
      return null;
    }

    if (choice !== 0 && choice !== 1) {
      console.error("[Voter] Invalid choice (must be 0 or 1)");
      return null;
    }

    console.log(`[Voter] Casting vote: ${choice === 1 ? "Yes" : "No"}`);

    // Encrypt the vote
    console.log("[Voter] Encrypting ballot...");
    const { ciphertext, randomness } = encrypt(
      choice,
      this.session.election.publicKey
    );

    // Generate validity proof
    console.log("[Voter] Generating zero-knowledge proof...");
    const proof = proveBallotValidity(
      ciphertext,
      choice,
      randomness,
      this.session.election.publicKey
    );

    // Create encrypted ballot
    const ballot: EncryptedBallot = {
      ciphertext,
      proof,
      nullifier: this.session.credential.nullifier,
      timestamp: Date.now(),
    };

    console.log("[Voter] Ballot created");

    return ballot;
  }

  /**
   * Store receipt after successful vote
   */
  storeReceipt(receipt: VoteReceipt): void {
    if (!this.session) {
      return;
    }

    this.session.receipt = receipt;
    console.log(
      `[Voter] Receipt stored: ${receipt.ballotHash.slice(0, 16)}...`
    );
  }

  /**
   * Get vote receipt
   */
  getReceipt(): VoteReceipt | null {
    return this.session?.receipt ?? null;
  }

  /**
   * Verify receipt (post-election)
   */
  verifyReceipt(merkleRoot: string): boolean {
    if (!this.session?.receipt) {
      console.error("[Voter] No receipt to verify");
      return false;
    }

    // In production, this would verify:
    // 1. Merkle inclusion proof against published root
    // 2. Canton signatures are valid
    // 3. Ballot hash matches

    console.log("[Voter] Verifying receipt...");
    console.log(`[Voter] Ballot hash: ${this.session.receipt.ballotHash}`);
    console.log(`[Voter] Block number: ${this.session.receipt.blockNumber}`);
    console.log(
      `[Voter] Canton signatures: ${
        Object.keys(this.session.receipt.cantonSignatures).length
      }`
    );

    // For POC, we just check the receipt exists and has required fields
    const isValid =
      this.session.receipt.ballotHash.length > 0 &&
      this.session.receipt.inclusionProof.length > 0 &&
      Object.keys(this.session.receipt.cantonSignatures).length > 0;

    console.log(`[Voter] Receipt valid: ${isValid}`);

    return isValid;
  }

  /**
   * Get credential (for submission)
   */
  getCredential(): BlindedCredential | null {
    return this.session?.credential ?? null;
  }

  /**
   * End session
   */
  endSession(): void {
    this.session = null;
    console.log("[Voter] Session ended");
  }

  /**
   * Display receipt (what voter can show)
   */
  displayReceipt(): string {
    if (!this.session?.receipt) {
      return "No receipt available";
    }

    const r = this.session.receipt;

    return `
╔════════════════════════════════════════════════════════════╗
║                     VOTE RECEIPT                           ║
╠════════════════════════════════════════════════════════════╣
║  Ballot Hash:     ${r.ballotHash.slice(0, 32)}...  ║
║  Block Number:    ${String(r.blockNumber).padEnd(39)}║
║  Timestamp:       ${new Date(r.timestamp).toISOString().padEnd(39)}║
║  Canton Sigs:     ${String(Object.keys(r.cantonSignatures).length).padEnd(
      39
    )}║
╠════════════════════════════════════════════════════════════╣
║  ✓ This vote is included in the tally                     ║
║  ✗ This receipt does NOT reveal your choice               ║
╚════════════════════════════════════════════════════════════╝`;
  }
}
