import { beforeEach, describe, expect, test } from "bun:test";
import { CantonFederation, CantonNode } from "./canton-node.js";
import { generateThresholdKeys } from "./elgamal.js";
import { registerMockVoter, resetSwiyuState } from "./swiyu.js";
import type { ElectionConfig } from "./types.js";
import { VoterClient } from "./voter-client.js";

describe("Full Election Integration", () => {
  const CANTONS = ["ZH", "BE", "VD", "GE", "TI"];
  const THRESHOLD = 3;
  const NUM_VOTERS = 10;

  let federation: CantonFederation;
  let election: ElectionConfig;
  let publicKey: string;
  let shares: { index: number; share: bigint }[];

  beforeEach(() => {
    resetSwiyuState();

    // Setup threshold keys
    const keys = generateThresholdKeys(THRESHOLD, CANTONS.length);
    publicKey = keys.publicKey;
    shares = keys.shares;

    // Setup federation
    federation = new CantonFederation(THRESHOLD, publicKey);
    CANTONS.forEach((canton, i) => {
      federation.addNode(
        new CantonNode({
          cantonCode: canton,
          name: canton,
          keyShare: shares[i].share,
          shareIndex: shares[i].index,
        })
      );
    });

    // Setup election
    election = {
      electionId: "integration-test-2026",
      title: "Integration Test Election",
      options: ["Yes", "No"],
      startTime: Date.now() - 1000,
      endTime: Date.now() + 3600000,
      publicKey,
      requiredCantons: THRESHOLD,
    };

    federation.initializeElection(election);
  });

  test("complete election with known vote distribution", async () => {
    // Predetermined votes: 6 Yes, 4 No
    const expectedVotes = [1, 1, 0, 1, 0, 1, 0, 1, 0, 1];
    const expectedYes = expectedVotes.filter((v) => v === 1).length;
    const expectedNo = expectedVotes.filter((v) => v === 0).length;

    const receipts = [];

    for (let i = 0; i < NUM_VOTERS; i++) {
      const voterId = `voter-${String(i).padStart(3, "0")}`;
      const canton = CANTONS[i % CANTONS.length];
      const vote = expectedVotes[i];

      // Register voter
      registerMockVoter(voterId, canton);

      // Create voter client
      const client = new VoterClient();
      client.startSession(voterId, election);

      // Authenticate
      const node = federation.getNode(canton)!;
      const credential = client.authenticate(node.getNonce());
      expect(credential).not.toBeNull();

      // Cast vote
      const ballot = client.castVote(vote);
      expect(ballot).not.toBeNull();

      // Submit to federation
      const result = await federation.submitBallot(
        ballot!,
        credential!,
        canton
      );
      expect(result.accepted).toBe(true);

      // Store receipt
      client.storeReceipt(result.receipt!);
      receipts.push(client.getReceipt());

      client.endSession();
    }

    // Verify all receipts exist
    expect(receipts.length).toBe(NUM_VOTERS);
    receipts.forEach((receipt) => {
      expect(receipt).not.toBeNull();
      expect(receipt?.ballotHash).toBeDefined();
    });

    // Tally votes
    const tally = await federation.tallyVotes(election);

    // Verify tally matches expected
    expect(tally.totalVotes).toBe(NUM_VOTERS);
    expect(tally.results.Yes).toBe(expectedYes);
    expect(tally.results.No).toBe(expectedNo);
    expect(tally.electionId).toBe(election.electionId);
  });

  test("prevents double voting across cantons", async () => {
    const voterId = "double-voter";
    registerMockVoter(voterId, "ZH");

    const client = new VoterClient();
    client.startSession(voterId, election);

    // First vote through ZH
    const nodeZH = federation.getNode("ZH")!;
    const credential1 = client.authenticate(nodeZH.getNonce());
    const ballot1 = client.castVote(1);
    const result1 = await federation.submitBallot(ballot1!, credential1!, "ZH");
    expect(result1.accepted).toBe(true);

    // Attempt second vote through BE
    const nodeBE = federation.getNode("BE")!;
    const credential2 = client.authenticate(nodeBE.getNonce());

    // Credential should be null because nullifier is already used
    expect(credential2).toBeNull();
  });

  test("all voters get verifiable receipts", async () => {
    const voters: { id: string; canton: string; vote: number }[] = [];

    // Register and vote
    for (let i = 0; i < 5; i++) {
      const voter = {
        id: `receipt-test-${i}`,
        canton: CANTONS[i],
        vote: i % 2,
      };
      voters.push(voter);
      registerMockVoter(voter.id, voter.canton);

      const client = new VoterClient();
      client.startSession(voter.id, election);

      const node = federation.getNode(voter.canton)!;
      const credential = client.authenticate(node.getNonce());
      const ballot = client.castVote(voter.vote);
      const result = await federation.submitBallot(
        ballot!,
        credential!,
        voter.canton
      );

      client.storeReceipt(result.receipt!);
      const receipt = client.getReceipt();

      // Verify receipt properties
      expect(receipt?.ballotHash.length).toBe(64); // SHA256 hex
      expect(receipt?.blockNumber).toBeGreaterThanOrEqual(0);
      expect(receipt?.timestamp).toBeLessThanOrEqual(Date.now());
      expect(
        Object.keys(receipt?.cantonSignatures || {}).length
      ).toBeGreaterThan(0);

      // Receipt should NOT contain vote value
      const receiptString = JSON.stringify(receipt);
      expect(receiptString).not.toContain(`"vote":${voter.vote}`);

      client.endSession();
    }
  });

  test("tally proof is generated", async () => {
    // Cast some votes
    for (let i = 0; i < 3; i++) {
      const voterId = `proof-test-${i}`;
      const canton = CANTONS[i];
      registerMockVoter(voterId, canton);

      const client = new VoterClient();
      client.startSession(voterId, election);

      const node = federation.getNode(canton)!;
      const credential = client.authenticate(node.getNonce());
      const ballot = client.castVote(1);
      await federation.submitBallot(ballot!, credential!, canton);

      client.endSession();
    }

    const tally = await federation.tallyVotes(election);

    // Verify proof exists
    expect(tally.proof).toBeDefined();
    expect(tally.proof.commitment).toBeDefined();
    expect(tally.proof.publicInputs.length).toBeGreaterThan(0);

    // Verify canton signatures
    expect(Object.keys(tally.cantonSignatures).length).toBe(CANTONS.length);
  });

  test("handles empty election", async () => {
    const tally = await federation.tallyVotes(election);

    expect(tally.totalVotes).toBe(0);
    expect(tally.results.Yes).toBe(0);
    expect(tally.results.No).toBe(0);
  });

  test("handles single vote", async () => {
    registerMockVoter("solo-voter", "ZH");

    const client = new VoterClient();
    client.startSession("solo-voter", election);

    const node = federation.getNode("ZH")!;
    const credential = client.authenticate(node.getNonce());
    const ballot = client.castVote(1);
    await federation.submitBallot(ballot!, credential!, "ZH");

    client.endSession();

    const tally = await federation.tallyVotes(election);

    expect(tally.totalVotes).toBe(1);
    expect(tally.results.Yes).toBe(1);
    expect(tally.results.No).toBe(0);
  });

  test("handles unanimous Yes vote", async () => {
    for (let i = 0; i < 5; i++) {
      const voterId = `unanimous-yes-${i}`;
      const canton = CANTONS[i];
      registerMockVoter(voterId, canton);

      const client = new VoterClient();
      client.startSession(voterId, election);

      const node = federation.getNode(canton)!;
      const credential = client.authenticate(node.getNonce());
      const ballot = client.castVote(1); // All vote Yes
      await federation.submitBallot(ballot!, credential!, canton);

      client.endSession();
    }

    const tally = await federation.tallyVotes(election);

    expect(tally.results.Yes).toBe(5);
    expect(tally.results.No).toBe(0);
  });

  test("handles unanimous No vote", async () => {
    for (let i = 0; i < 5; i++) {
      const voterId = `unanimous-no-${i}`;
      const canton = CANTONS[i];
      registerMockVoter(voterId, canton);

      const client = new VoterClient();
      client.startSession(voterId, election);

      const node = federation.getNode(canton)!;
      const credential = client.authenticate(node.getNonce());
      const ballot = client.castVote(0); // All vote No
      await federation.submitBallot(ballot!, credential!, canton);

      client.endSession();
    }

    const tally = await federation.tallyVotes(election);

    expect(tally.results.Yes).toBe(0);
    expect(tally.results.No).toBe(5);
  });
});
