// Mock swiyu authentication module
// Simulates OID4VP credential presentation flow

import { sha256 } from "@noble/hashes/sha256.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import type { BlindedCredential, SwiyuCredential } from "./types.js";

/**
 * Mock swiyu credential store
 * In production, this comes from the swiyu wallet
 */
const MOCK_CREDENTIALS: Map<string, SwiyuCredential> = new Map();

/**
 * Used nullifiers (prevents double voting)
 */
const USED_NULLIFIERS: Set<string> = new Set();

/**
 * Register a mock voter (for testing)
 */
export function registerMockVoter(
  voterId: string,
  cantonCode: string,
  municipalityCode: string = "001"
): SwiyuCredential {
  const credential: SwiyuCredential = {
    id: voterId,
    cantonCode,
    municipalityCode,
    isEligible: true,
    issuedAt: Date.now(),
    expiresAt: Date.now() + 365 * 24 * 60 * 60 * 1000, // 1 year
  };

  MOCK_CREDENTIALS.set(voterId, credential);
  return credential;
}

/**
 * Simulate OID4VP presentation request
 * Returns the claims the verifier is requesting
 */
export interface PresentationRequest {
  requestId: string;
  verifier: string;
  requestedClaims: string[];
  nonce: string;
  timestamp: number;
}

export function createPresentationRequest(
  verifier: string,
  electionId: string
): PresentationRequest {
  return {
    requestId: generateId(),
    verifier,
    requestedClaims: ["isEligible", "cantonCode"],
    nonce: generateId(),
    timestamp: Date.now(),
  };
}

/**
 * Simulate selective disclosure presentation
 * Voter reveals only required claims
 */
export function presentCredential(
  voterId: string,
  request: PresentationRequest,
  electionId: string
): BlindedCredential | null {
  const credential = MOCK_CREDENTIALS.get(voterId);

  if (!credential) {
    console.error(`No credential found for voter ${voterId}`);
    return null;
  }

  if (!credential.isEligible) {
    console.error(`Voter ${voterId} is not eligible`);
    return null;
  }

  if (credential.expiresAt < Date.now()) {
    console.error(`Credential expired for voter ${voterId}`);
    return null;
  }

  // Generate nullifier: H(credential_id || election_id || secret)
  // This is deterministic per election, preventing double voting
  // But unlinkable across elections
  const nullifier = generateNullifier(credential.id, electionId);

  // Check if already voted
  if (USED_NULLIFIERS.has(nullifier)) {
    console.error(`Voter has already voted in election ${electionId}`);
    return null;
  }

  // Generate blinded credential (selective disclosure)
  const blinded: BlindedCredential = {
    nullifier,
    cantonCode: credential.cantonCode,
    isEligible: true,
    proof: generateCredentialProof(credential, request.nonce),
  };

  return blinded;
}

/**
 * Mark nullifier as used (called after successful vote submission)
 */
export function markNullifierUsed(nullifier: string): void {
  USED_NULLIFIERS.add(nullifier);
}

/**
 * Check if nullifier has been used
 */
export function isNullifierUsed(nullifier: string): boolean {
  return USED_NULLIFIERS.has(nullifier);
}

/**
 * Verify blinded credential
 */
export function verifyBlindedCredential(
  blinded: BlindedCredential,
  nonce: string
): boolean {
  // In production, this verifies the SD-JWT presentation
  // Here we do simplified checks
  if (!blinded.proof || !blinded.nullifier) {
    return false;
  }

  if (!blinded.isEligible) {
    return false;
  }

  // For POC: verify proof is properly formatted (64-char hex)
  // In production, this would verify SD-JWT cryptographic proof
  if (blinded.proof.length !== 64) {
    return false;
  }

  // Verify it's valid hex
  if (!/^[0-9a-f]+$/.test(blinded.proof)) {
    return false;
  }

  return true;
}

/**
 * Generate deterministic nullifier
 */
function generateNullifier(credentialId: string, electionId: string): string {
  const input = `nullifier:${credentialId}:${electionId}`;
  const hash = sha256(new TextEncoder().encode(input));
  return bytesToHex(hash);
}

/**
 * Generate credential proof (mock)
 */
function generateCredentialProof(
  credential: SwiyuCredential,
  nonce: string
): string {
  const proofInput = `proof:${credential.id}:${credential.cantonCode}:${nonce}`;
  const hash = sha256(new TextEncoder().encode(proofInput));
  return bytesToHex(hash);
}

/**
 * Generate random ID
 */
function generateId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

/**
 * Reset state (for testing)
 */
export function resetSwiyuState(): void {
  MOCK_CREDENTIALS.clear();
  USED_NULLIFIERS.clear();
}

/**
 * Get mock credential (for testing)
 */
export function getMockCredential(
  voterId: string
): SwiyuCredential | undefined {
  return MOCK_CREDENTIALS.get(voterId);
}
