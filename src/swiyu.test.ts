import { beforeEach, describe, expect, test } from "bun:test";
import {
  createPresentationRequest,
  getMockCredential,
  isNullifierUsed,
  markNullifierUsed,
  presentCredential,
  registerMockVoter,
  resetSwiyuState,
  verifyBlindedCredential,
} from "./swiyu.js";

describe("Swiyu Authentication", () => {
  beforeEach(() => {
    resetSwiyuState();
  });

  test("registers a mock voter", () => {
    const credential = registerMockVoter("voter-001", "ZH");

    expect(credential.id).toBe("voter-001");
    expect(credential.cantonCode).toBe("ZH");
    expect(credential.isEligible).toBe(true);
    expect(credential.issuedAt).toBeLessThanOrEqual(Date.now());
    expect(credential.expiresAt).toBeGreaterThan(Date.now());
  });

  test("retrieves registered voter", () => {
    registerMockVoter("voter-001", "ZH");
    const credential = getMockCredential("voter-001");

    expect(credential).toBeDefined();
    expect(credential?.id).toBe("voter-001");
  });

  test("returns undefined for unregistered voter", () => {
    const credential = getMockCredential("nonexistent");
    expect(credential).toBeUndefined();
  });

  test("creates presentation request", () => {
    const request = createPresentationRequest("SwissVote", "election-001");

    expect(request.verifier).toBe("SwissVote");
    expect(request.requestedClaims).toContain("isEligible");
    expect(request.requestedClaims).toContain("cantonCode");
    expect(request.nonce).toBeDefined();
    expect(request.nonce.length).toBe(32);
  });
});

describe("Credential Presentation", () => {
  beforeEach(() => {
    resetSwiyuState();
  });

  test("presents credential for registered voter", () => {
    registerMockVoter("voter-001", "ZH");
    const request = createPresentationRequest("SwissVote", "election-001");

    const blinded = presentCredential("voter-001", request, "election-001");

    expect(blinded).not.toBeNull();
    expect(blinded?.nullifier).toBeDefined();
    expect(blinded?.cantonCode).toBe("ZH");
    expect(blinded?.isEligible).toBe(true);
    expect(blinded?.proof).toBeDefined();
  });

  test("returns null for unregistered voter", () => {
    const request = createPresentationRequest("SwissVote", "election-001");
    const blinded = presentCredential("nonexistent", request, "election-001");

    expect(blinded).toBeNull();
  });

  test("generates deterministic nullifier per election", () => {
    registerMockVoter("voter-001", "ZH");
    const request = createPresentationRequest("SwissVote", "election-001");

    const blinded1 = presentCredential("voter-001", request, "election-001");

    // Reset to allow re-presentation
    resetSwiyuState();
    registerMockVoter("voter-001", "ZH");

    const blinded2 = presentCredential("voter-001", request, "election-001");

    // Same voter + same election = same nullifier
    expect(blinded1?.nullifier).toBe(blinded2?.nullifier);
  });

  test("generates different nullifiers for different elections", () => {
    registerMockVoter("voter-001", "ZH");

    const request1 = createPresentationRequest("SwissVote", "election-001");
    const blinded1 = presentCredential("voter-001", request1, "election-001");

    // Reset and re-register for second election
    resetSwiyuState();
    registerMockVoter("voter-001", "ZH");

    const request2 = createPresentationRequest("SwissVote", "election-002");
    const blinded2 = presentCredential("voter-001", request2, "election-002");

    // Different elections = different nullifiers (unlinkability)
    expect(blinded1?.nullifier).not.toBe(blinded2?.nullifier);
  });

  test("prevents double voting (same election)", () => {
    registerMockVoter("voter-001", "ZH");
    const request = createPresentationRequest("SwissVote", "election-001");

    const blinded1 = presentCredential("voter-001", request, "election-001");
    expect(blinded1).not.toBeNull();

    // Mark as used
    markNullifierUsed(blinded1!.nullifier);

    // Try to present again
    const blinded2 = presentCredential("voter-001", request, "election-001");
    expect(blinded2).toBeNull();
  });
});

describe("Blinded Credential Verification", () => {
  beforeEach(() => {
    resetSwiyuState();
  });

  test("verifies valid blinded credential", () => {
    registerMockVoter("voter-001", "ZH");
    const request = createPresentationRequest("SwissVote", "election-001");
    const blinded = presentCredential("voter-001", request, "election-001");

    expect(blinded).not.toBeNull();
    const isValid = verifyBlindedCredential(blinded!, request.nonce);
    expect(isValid).toBe(true);
  });

  test("rejects credential with missing proof", () => {
    const invalid = {
      nullifier: "abc123",
      cantonCode: "ZH",
      isEligible: true,
      proof: "",
    };

    const isValid = verifyBlindedCredential(invalid, "nonce");
    expect(isValid).toBe(false);
  });

  test("rejects credential with missing nullifier", () => {
    const invalid = {
      nullifier: "",
      cantonCode: "ZH",
      isEligible: true,
      proof: "a".repeat(64),
    };

    const isValid = verifyBlindedCredential(invalid, "nonce");
    expect(isValid).toBe(false);
  });

  test("rejects ineligible credential", () => {
    const invalid = {
      nullifier:
        "abc123abc123abc123abc123abc123abc123abc123abc123abc123abc123abcd",
      cantonCode: "ZH",
      isEligible: false,
      proof: "a".repeat(64),
    };

    const isValid = verifyBlindedCredential(invalid, "nonce");
    expect(isValid).toBe(false);
  });
});

describe("Nullifier Management", () => {
  beforeEach(() => {
    resetSwiyuState();
  });

  test("nullifier not used initially", () => {
    const isUsed = isNullifierUsed("some-nullifier");
    expect(isUsed).toBe(false);
  });

  test("marks nullifier as used", () => {
    markNullifierUsed("some-nullifier");
    const isUsed = isNullifierUsed("some-nullifier");
    expect(isUsed).toBe(true);
  });

  test("different nullifiers are independent", () => {
    markNullifierUsed("nullifier-1");

    expect(isNullifierUsed("nullifier-1")).toBe(true);
    expect(isNullifierUsed("nullifier-2")).toBe(false);
  });

  test("reset clears used nullifiers", () => {
    markNullifierUsed("some-nullifier");
    expect(isNullifierUsed("some-nullifier")).toBe(true);

    resetSwiyuState();
    expect(isNullifierUsed("some-nullifier")).toBe(false);
  });
});
