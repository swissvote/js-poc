import { beforeEach, describe, expect, test } from "bun:test";
import { CantonFederation, CantonNode } from "./canton-node.js";
import { encrypt, generateThresholdKeys } from "./elgamal.js";
import {
  createPresentationRequest,
  presentCredential,
  registerMockVoter,
  resetSwiyuState,
} from "./swiyu.js";
import type { ElectionConfig, EncryptedBallot } from "./types.js";
import { proveBallotValidity } from "./zkproof.js";

describe("Canton Node", () => {
  let node: CantonNode;
  let election: ElectionConfig;
  let publicKey: string;
  let shares: { index: number; share: bigint }[];

  beforeEach(() => {
    resetSwiyuState();

    const keys = generateThresholdKeys(2, 3);
    publicKey = keys.publicKey;
    shares = keys.shares;

    node = new CantonNode({
      cantonCode: "ZH",
      name: "Zürich",
      keyShare: shares[0].share,
      shareIndex: shares[0].index,
    });

    election = {
      electionId: "test-election",
      title: "Test Election",
      options: ["Yes", "No"],
      startTime: Date.now() - 1000,
      endTime: Date.now() + 3600000,
      publicKey,
      requiredCantons: 2,
    };
  });

  test("initializes for election", () => {
    node.initializeElection(election);
    expect(node.getBallotCount()).toBe(0);
    expect(node.getCantonCode()).toBe("ZH");
  });

  test("provides nonce for authentication", () => {
    node.initializeElection(election);
    const nonce = node.getNonce();

    expect(nonce).toBeDefined();
    expect(nonce.length).toBe(32);
  });

  test("accepts valid ballot", async () => {
    node.initializeElection(election);
    registerMockVoter("voter-001", "ZH");

    // Authenticate
    const request = createPresentationRequest("SwissVote", election.electionId);
    request.nonce = node.getNonce();
    const credential = presentCredential(
      "voter-001",
      request,
      election.electionId
    );

    // Create ballot
    const { ciphertext, randomness } = encrypt(1, publicKey);
    const proof = proveBallotValidity(ciphertext, 1, randomness, publicKey);
    const ballot: EncryptedBallot = {
      ciphertext,
      proof,
      nullifier: credential!.nullifier,
      timestamp: Date.now(),
    };

    const result = await node.receiveBallot(ballot, credential!);

    expect(result.accepted).toBe(true);
    expect(result.receipt).toBeDefined();
    expect(node.getBallotCount()).toBe(1);
  });

  test("rejects ballot without active election", async () => {
    registerMockVoter("voter-001", "ZH");
    const request = createPresentationRequest("SwissVote", "test");
    const credential = presentCredential("voter-001", request, "test");

    const { ciphertext, randomness } = encrypt(1, publicKey);
    const proof = proveBallotValidity(ciphertext, 1, randomness, publicKey);
    const ballot: EncryptedBallot = {
      ciphertext,
      proof,
      nullifier: credential!.nullifier,
      timestamp: Date.now(),
    };

    const result = await node.receiveBallot(ballot, credential!);

    expect(result.accepted).toBe(false);
    expect(result.error).toBe("No active election");
  });

  test("rejects double voting", async () => {
    node.initializeElection(election);
    registerMockVoter("voter-001", "ZH");

    const request = createPresentationRequest("SwissVote", election.electionId);
    request.nonce = node.getNonce();
    const credential = presentCredential(
      "voter-001",
      request,
      election.electionId
    );

    const { ciphertext, randomness } = encrypt(1, publicKey);
    const proof = proveBallotValidity(ciphertext, 1, randomness, publicKey);
    const ballot: EncryptedBallot = {
      ciphertext,
      proof,
      nullifier: credential!.nullifier,
      timestamp: Date.now(),
    };

    // First vote
    const result1 = await node.receiveBallot(ballot, credential!);
    expect(result1.accepted).toBe(true);

    // Second vote with same nullifier
    const result2 = await node.receiveBallot(ballot, credential!);
    expect(result2.accepted).toBe(false);
    expect(result2.error).toBe("Already voted");
  });

  test("generates decryption share", () => {
    node.initializeElection(election);

    const { ciphertext } = encrypt(1, publicKey);
    const share = node.generateDecryptionShare(ciphertext);

    expect(share.index).toBe(shares[0].index);
    expect(share.value).toBeDefined();
  });
});

describe("Canton Federation", () => {
  let federation: CantonFederation;
  let election: ElectionConfig;
  let publicKey: string;
  let shares: { index: number; share: bigint }[];

  const CANTONS = ["ZH", "BE", "VD"];
  const THRESHOLD = 2;

  beforeEach(() => {
    resetSwiyuState();

    const keys = generateThresholdKeys(THRESHOLD, CANTONS.length);
    publicKey = keys.publicKey;
    shares = keys.shares;

    federation = new CantonFederation(THRESHOLD, publicKey);

    CANTONS.forEach((canton, i) => {
      const node = new CantonNode({
        cantonCode: canton,
        name: canton,
        keyShare: shares[i].share,
        shareIndex: shares[i].index,
      });
      federation.addNode(node);
    });

    election = {
      electionId: "federation-test",
      title: "Federation Test Election",
      options: ["Yes", "No"],
      startTime: Date.now() - 1000,
      endTime: Date.now() + 3600000,
      publicKey,
      requiredCantons: THRESHOLD,
    };
  });

  test("adds all canton nodes", () => {
    const nodes = federation.getAllNodes();
    expect(nodes.length).toBe(3);
  });

  test("retrieves node by canton code", () => {
    const node = federation.getNode("ZH");
    expect(node).toBeDefined();
    expect(node?.getCantonCode()).toBe("ZH");
  });

  test("initializes election on all nodes", () => {
    federation.initializeElection(election);

    for (const node of federation.getAllNodes()) {
      expect(node.getBallotCount()).toBe(0);
    }
  });

  test("submits ballot through federation", async () => {
    federation.initializeElection(election);
    registerMockVoter("voter-001", "ZH");

    const node = federation.getNode("ZH")!;
    const request = createPresentationRequest("SwissVote", election.electionId);
    request.nonce = node.getNonce();
    const credential = presentCredential(
      "voter-001",
      request,
      election.electionId
    );

    const { ciphertext, randomness } = encrypt(1, publicKey);
    const proof = proveBallotValidity(ciphertext, 1, randomness, publicKey);
    const ballot: EncryptedBallot = {
      ciphertext,
      proof,
      nullifier: credential!.nullifier,
      timestamp: Date.now(),
    };

    const result = await federation.submitBallot(ballot, credential!, "ZH");

    expect(result.accepted).toBe(true);
    expect(result.receipt).toBeDefined();
  });

  test("tallies votes correctly", async () => {
    federation.initializeElection(election);

    // Register and vote for 3 voters
    const votes = [1, 0, 1]; // 2 yes, 1 no

    for (let i = 0; i < votes.length; i++) {
      const voterId = `voter-${i}`;
      const canton = CANTONS[i];

      registerMockVoter(voterId, canton);

      const node = federation.getNode(canton)!;
      const request = createPresentationRequest(
        "SwissVote",
        election.electionId
      );
      request.nonce = node.getNonce();
      const credential = presentCredential(
        voterId,
        request,
        election.electionId
      );

      const { ciphertext, randomness } = encrypt(votes[i], publicKey);
      const proof = proveBallotValidity(
        ciphertext,
        votes[i],
        randomness,
        publicKey
      );
      const ballot: EncryptedBallot = {
        ciphertext,
        proof,
        nullifier: credential!.nullifier,
        timestamp: Date.now(),
      };

      await federation.submitBallot(ballot, credential!, canton);
    }

    const tally = await federation.tallyVotes(election);

    expect(tally.totalVotes).toBe(3);
    expect(tally.results.Yes).toBe(2);
    expect(tally.results.No).toBe(1);
    expect(Object.keys(tally.cantonSignatures).length).toBe(3);
  });

  test("returns empty tally with no votes", async () => {
    federation.initializeElection(election);

    const tally = await federation.tallyVotes(election);

    expect(tally.totalVotes).toBe(0);
    expect(tally.results.Yes).toBe(0);
    expect(tally.results.No).toBe(0);
  });
});
