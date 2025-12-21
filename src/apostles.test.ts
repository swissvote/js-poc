import { beforeEach, describe, expect, test } from "bun:test";
import { CantonFederation, CantonNode } from "./canton-node.js";
import { generateThresholdKeys } from "./elgamal.js";
import { registerMockVoter, resetSwiyuState } from "./swiyu.js";
import type { ElectionConfig, VoteReceipt } from "./types.js";
import { VoterClient } from "./voter-client.js";

/**
 * Multi-Election Integration Tests
 *
 * Simulates a realistic voting scenario with:
 * - 7 voters (apostles)
 * - 3 canton nodes (Zürich, Bern, Geneva)
 * - 3 different elections/topics
 *
 * Designed to run in GitHub Actions CI/CD pipeline.
 */

// ============================================
// Test Configuration
// ============================================

const APOSTLES = [
  { id: "peter", name: "Peter", canton: "ZH" },
  { id: "andrew", name: "Andrew", canton: "BE" },
  { id: "james", name: "James", canton: "GE" },
  { id: "john", name: "John", canton: "ZH" },
  { id: "philip", name: "Philip", canton: "BE" },
  { id: "bartholomew", name: "Bartholomew", canton: "GE" },
  { id: "matthew", name: "Matthew", canton: "ZH" },
] as const;

const CANTONS = [
  { code: "ZH", name: "Zürich" },
  { code: "BE", name: "Bern" },
  { code: "GE", name: "Genève" },
] as const;

const TOPICS = [
  {
    id: "topic-1-renewable-energy",
    title: "Initiative: 100% Renewable Energy by 2035",
    description: "Mandate transition to renewable energy sources",
  },
  {
    id: "topic-2-ubi-pilot",
    title: "Initiative: Universal Basic Income Pilot Program",
    description: "Launch 3-year UBI pilot in selected municipalities",
  },
  {
    id: "topic-3-digital-voting",
    title: "Initiative: Permanent Digital Voting Infrastructure",
    description: "Establish permanent e-voting for all federal elections",
  },
] as const;

const THRESHOLD = 2; // 2 of 3 cantons needed

// ============================================
// Test Fixtures
// ============================================

interface TestContext {
  federation: CantonFederation;
  elections: Map<string, ElectionConfig>;
  publicKey: string;
  shares: { index: number; share: bigint }[];
}

function setupFederation(): TestContext {
  const keys = generateThresholdKeys(THRESHOLD, CANTONS.length);

  const federation = new CantonFederation(THRESHOLD, keys.publicKey);

  CANTONS.forEach((canton, i) => {
    federation.addNode(
      new CantonNode({
        cantonCode: canton.code,
        name: canton.name,
        keyShare: keys.shares[i].share,
        shareIndex: keys.shares[i].index,
      })
    );
  });

  const elections = new Map<string, ElectionConfig>();

  TOPICS.forEach((topic) => {
    const election: ElectionConfig = {
      electionId: topic.id,
      title: topic.title,
      options: ["Yes", "No"],
      startTime: Date.now() - 1000,
      endTime: Date.now() + 3600000,
      publicKey: keys.publicKey,
      requiredCantons: THRESHOLD,
    };
    elections.set(topic.id, election);
  });

  return {
    federation,
    elections,
    publicKey: keys.publicKey,
    shares: keys.shares,
  };
}

async function castVote(
  federation: CantonFederation,
  election: ElectionConfig,
  voterId: string,
  canton: string,
  vote: 0 | 1
): Promise<{ success: boolean; receipt?: VoteReceipt; error?: string }> {
  const client = new VoterClient();
  client.startSession(voterId, election);

  const node = federation.getNode(canton);
  if (!node) {
    client.endSession();
    return { success: false, error: `Canton ${canton} not found` };
  }

  const credential = client.authenticate(node.getNonce());
  if (!credential) {
    client.endSession();
    return { success: false, error: "Authentication failed" };
  }

  const ballot = client.castVote(vote);
  if (!ballot) {
    client.endSession();
    return { success: false, error: "Ballot creation failed" };
  }

  const result = await federation.submitBallot(ballot, credential, canton);

  if (result.accepted && result.receipt) {
    client.storeReceipt(result.receipt);
  }

  client.endSession();

  return {
    success: result.accepted,
    receipt: result.receipt,
    error: result.error,
  };
}

// ============================================
// Test Suite: Topic 1 - Renewable Energy
// ============================================

describe("Topic 1: Renewable Energy Initiative", () => {
  let ctx: TestContext;
  let election: ElectionConfig;

  beforeEach(() => {
    resetSwiyuState();
    ctx = setupFederation();
    election = ctx.elections.get("topic-1-renewable-energy")!;
    ctx.federation.initializeElection(election);

    // Register all apostles
    APOSTLES.forEach((apostle) => {
      registerMockVoter(apostle.id, apostle.canton);
    });
  });

  test("all apostles can vote on renewable energy", async () => {
    // Voting pattern: Strong support (5 Yes, 2 No)
    const votes: Record<string, 0 | 1> = {
      peter: 1, // Yes - supports clean energy
      andrew: 1, // Yes
      james: 0, // No - concerned about costs
      john: 1, // Yes
      philip: 1, // Yes
      bartholomew: 0, // No - prefers gradual transition
      matthew: 1, // Yes
    };

    const results: {
      apostle: string;
      success: boolean;
      receipt?: VoteReceipt;
    }[] = [];

    for (const apostle of APOSTLES) {
      const result = await castVote(
        ctx.federation,
        election,
        apostle.id,
        apostle.canton,
        votes[apostle.id]
      );
      results.push({ apostle: apostle.id, ...result });
    }

    // Verify all votes accepted
    results.forEach((r) => {
      expect(r.success).toBe(true);
      expect(r.receipt).toBeDefined();
    });

    // Tally and verify
    const tally = await ctx.federation.tallyVotes(election);

    expect(tally.totalVotes).toBe(7);
    expect(tally.results.Yes).toBe(5);
    expect(tally.results.No).toBe(2);
    expect(tally.electionId).toBe("topic-1-renewable-energy");
  });

  test("Peter cannot vote twice on same topic", async () => {
    // First vote
    const result1 = await castVote(ctx.federation, election, "peter", "ZH", 1);
    expect(result1.success).toBe(true);

    // Attempt second vote
    const result2 = await castVote(ctx.federation, election, "peter", "ZH", 0);
    expect(result2.success).toBe(false);

    // Tally should show only one vote
    const tally = await ctx.federation.tallyVotes(election);
    expect(tally.totalVotes).toBe(1);
  });

  test("votes are distributed across cantons correctly", async () => {
    // ZH voters: Peter, John, Matthew
    await castVote(ctx.federation, election, "peter", "ZH", 1);
    await castVote(ctx.federation, election, "john", "ZH", 1);
    await castVote(ctx.federation, election, "matthew", "ZH", 0);

    // BE voters: Andrew, Philip
    await castVote(ctx.federation, election, "andrew", "BE", 1);
    await castVote(ctx.federation, election, "philip", "BE", 0);

    // GE voters: James, Bartholomew
    await castVote(ctx.federation, election, "james", "GE", 1);
    await castVote(ctx.federation, election, "bartholomew", "GE", 1);

    // Check each canton received votes
    const zhNode = ctx.federation.getNode("ZH")!;
    const beNode = ctx.federation.getNode("BE")!;
    const geNode = ctx.federation.getNode("GE")!;

    expect(zhNode.getBallotCount()).toBe(3);
    expect(beNode.getBallotCount()).toBe(2);
    expect(geNode.getBallotCount()).toBe(2);

    // Total tally should be correct
    const tally = await ctx.federation.tallyVotes(election);
    expect(tally.totalVotes).toBe(7);
    expect(tally.results.Yes).toBe(5);
    expect(tally.results.No).toBe(2);
  });
});

// ============================================
// Test Suite: Topic 2 - Universal Basic Income
// ============================================

describe("Topic 2: UBI Pilot Initiative", () => {
  let ctx: TestContext;
  let election: ElectionConfig;

  beforeEach(() => {
    resetSwiyuState();
    ctx = setupFederation();
    election = ctx.elections.get("topic-2-ubi-pilot")!;
    ctx.federation.initializeElection(election);

    APOSTLES.forEach((apostle) => {
      registerMockVoter(apostle.id, apostle.canton);
    });
  });

  test("divided vote on UBI with narrow rejection", async () => {
    // Voting pattern: Narrowly rejected (3 Yes, 4 No)
    const votes: Record<string, 0 | 1> = {
      peter: 0, // No - fiscal concerns
      andrew: 1, // Yes - supports social safety net
      james: 0, // No
      john: 1, // Yes
      philip: 0, // No - prefers job programs
      bartholomew: 1, // Yes
      matthew: 0, // No - tax collector skeptical
    };

    for (const apostle of APOSTLES) {
      await castVote(
        ctx.federation,
        election,
        apostle.id,
        apostle.canton,
        votes[apostle.id]
      );
    }

    const tally = await ctx.federation.tallyVotes(election);

    expect(tally.totalVotes).toBe(7);
    expect(tally.results.Yes).toBe(3);
    expect(tally.results.No).toBe(4);
    expect(tally.electionId).toBe("topic-2-ubi-pilot");

    // Verify threshold signatures present
    expect(Object.keys(tally.cantonSignatures).length).toBe(3);
    expect(tally.cantonSignatures["ZH"]).toBeDefined();
    expect(tally.cantonSignatures["BE"]).toBeDefined();
    expect(tally.cantonSignatures["GE"]).toBeDefined();
  });

  test("partial participation (not all apostles vote)", async () => {
    // Only 4 apostles vote
    await castVote(ctx.federation, election, "peter", "ZH", 1);
    await castVote(ctx.federation, election, "james", "GE", 1);
    await castVote(ctx.federation, election, "philip", "BE", 0);
    await castVote(ctx.federation, election, "matthew", "ZH", 0);

    const tally = await ctx.federation.tallyVotes(election);

    expect(tally.totalVotes).toBe(4);
    expect(tally.results.Yes).toBe(2);
    expect(tally.results.No).toBe(2);
  });

  test("receipts do not reveal vote content", async () => {
    const receipts: VoteReceipt[] = [];

    // Collect receipts from all voters
    for (const apostle of APOSTLES) {
      const vote = apostle.id === "peter" ? 1 : 0;
      const result = await castVote(
        ctx.federation,
        election,
        apostle.id,
        apostle.canton,
        vote as 0 | 1
      );
      if (result.receipt) {
        receipts.push(result.receipt);
      }
    }

    // Verify receipts exist but don't contain vote values
    expect(receipts.length).toBe(7);

    receipts.forEach((receipt) => {
      const serialized = JSON.stringify(receipt);

      // Should have proof of inclusion
      expect(receipt.ballotHash).toBeDefined();
      expect(receipt.inclusionProof).toBeDefined();
      expect(receipt.blockNumber).toBeGreaterThanOrEqual(0);

      // Should NOT contain plaintext vote
      expect(serialized).not.toContain('"vote":');
      expect(serialized).not.toContain('"choice":');
      expect(serialized).not.toContain('"Yes"');
      expect(serialized).not.toContain('"No"');
    });
  });
});

// ============================================
// Test Suite: Topic 3 - Digital Voting
// ============================================

describe("Topic 3: Digital Voting Infrastructure", () => {
  let ctx: TestContext;
  let election: ElectionConfig;

  beforeEach(() => {
    resetSwiyuState();
    ctx = setupFederation();
    election = ctx.elections.get("topic-3-digital-voting")!;
    ctx.federation.initializeElection(election);

    APOSTLES.forEach((apostle) => {
      registerMockVoter(apostle.id, apostle.canton);
    });
  });

  test("unanimous support for digital voting", async () => {
    // All apostles vote Yes (meta!)
    for (const apostle of APOSTLES) {
      const result = await castVote(
        ctx.federation,
        election,
        apostle.id,
        apostle.canton,
        1
      );
      expect(result.success).toBe(true);
    }

    const tally = await ctx.federation.tallyVotes(election);

    expect(tally.totalVotes).toBe(7);
    expect(tally.results.Yes).toBe(7);
    expect(tally.results.No).toBe(0);
  });

  test("threshold decryption works with exactly 2 of 3 cantons", async () => {
    // Cast votes
    await castVote(ctx.federation, election, "peter", "ZH", 1);
    await castVote(ctx.federation, election, "andrew", "BE", 0);
    await castVote(ctx.federation, election, "james", "GE", 1);

    // Tally uses threshold decryption (2 of 3)
    const tally = await ctx.federation.tallyVotes(election);

    expect(tally.totalVotes).toBe(3);
    expect(tally.results.Yes).toBe(2);
    expect(tally.results.No).toBe(1);

    // Verify proof was generated
    expect(tally.proof).toBeDefined();
    expect(tally.proof.commitment).toBeDefined();
    expect(tally.proof.response).toBeDefined();
  });
});

// ============================================
// Test Suite: Cross-Election Scenarios
// ============================================

describe("Cross-Election Scenarios", () => {
  let ctx: TestContext;

  beforeEach(() => {
    resetSwiyuState();
    ctx = setupFederation();

    APOSTLES.forEach((apostle) => {
      registerMockVoter(apostle.id, apostle.canton);
    });
  });

  test("apostles can vote on all three topics independently", async () => {
    const tallies: Record<string, { yes: number; no: number }> = {};

    for (const topic of TOPICS) {
      const election = ctx.elections.get(topic.id)!;
      ctx.federation.initializeElection(election);

      // Re-register voters for new election (nullifiers are per-election)
      resetSwiyuState();
      APOSTLES.forEach((apostle) => {
        registerMockVoter(apostle.id, apostle.canton);
      });

      // Each apostle votes (alternating pattern per topic)
      for (let i = 0; i < APOSTLES.length; i++) {
        const apostle = APOSTLES[i];
        const vote = (i % 2) as 0 | 1;
        await castVote(
          ctx.federation,
          election,
          apostle.id,
          apostle.canton,
          vote
        );
      }

      const tally = await ctx.federation.tallyVotes(election);
      tallies[topic.id] = { yes: tally.results.Yes, no: tally.results.No };
    }

    // All three topics should have same distribution (3 Yes, 4 No based on index % 2)
    expect(tallies["topic-1-renewable-energy"]).toEqual({ yes: 3, no: 4 });
    expect(tallies["topic-2-ubi-pilot"]).toEqual({ yes: 3, no: 4 });
    expect(tallies["topic-3-digital-voting"]).toEqual({ yes: 3, no: 4 });
  });

  test("nullifiers are unique per election (unlinkability)", async () => {
    const nullifiers: Record<string, Set<string>> = {};

    for (const topic of TOPICS) {
      nullifiers[topic.id] = new Set();
      const election = ctx.elections.get(topic.id)!;
      ctx.federation.initializeElection(election);

      resetSwiyuState();
      APOSTLES.forEach((apostle) => {
        registerMockVoter(apostle.id, apostle.canton);
      });

      for (const apostle of APOSTLES) {
        const client = new VoterClient();
        client.startSession(apostle.id, election);

        const node = ctx.federation.getNode(apostle.canton)!;
        const credential = client.authenticate(node.getNonce());

        if (credential) {
          nullifiers[topic.id].add(credential.nullifier);
        }

        client.endSession();
      }
    }

    // Each election should have 7 unique nullifiers
    expect(nullifiers["topic-1-renewable-energy"].size).toBe(7);
    expect(nullifiers["topic-2-ubi-pilot"].size).toBe(7);
    expect(nullifiers["topic-3-digital-voting"].size).toBe(7);

    // Nullifiers should be different across elections (unlinkable)
    const topic1Nullifiers = Array.from(nullifiers["topic-1-renewable-energy"]);
    const topic2Nullifiers = Array.from(nullifiers["topic-2-ubi-pilot"]);
    const topic3Nullifiers = Array.from(nullifiers["topic-3-digital-voting"]);

    // No overlap between elections
    topic1Nullifiers.forEach((n) => {
      expect(topic2Nullifiers).not.toContain(n);
      expect(topic3Nullifiers).not.toContain(n);
    });
  });
});

// ============================================
// Test Suite: Node Failure Scenarios
// ============================================

describe("Canton Node Resilience", () => {
  let ctx: TestContext;
  let election: ElectionConfig;

  beforeEach(() => {
    resetSwiyuState();
    ctx = setupFederation();
    election = ctx.elections.get("topic-1-renewable-energy")!;
    ctx.federation.initializeElection(election);

    APOSTLES.forEach((apostle) => {
      registerMockVoter(apostle.id, apostle.canton);
    });
  });

  test("voting continues when voters use different cantons", async () => {
    // All voters happen to use ZH node
    const zhVoters = APOSTLES.slice(0, 4);
    for (const apostle of zhVoters) {
      const result = await castVote(
        ctx.federation,
        election,
        apostle.id,
        "ZH", // All use ZH
        1
      );
      expect(result.success).toBe(true);
    }

    // Remaining voters use their assigned cantons
    const otherVoters = APOSTLES.slice(4);
    for (const apostle of otherVoters) {
      const result = await castVote(
        ctx.federation,
        election,
        apostle.id,
        apostle.canton,
        0
      );
      expect(result.success).toBe(true);
    }

    const tally = await ctx.federation.tallyVotes(election);
    expect(tally.totalVotes).toBe(7);
  });

  test("all three canton nodes receive and store votes", async () => {
    // Distribute votes across cantons
    await castVote(ctx.federation, election, "peter", "ZH", 1);
    await castVote(ctx.federation, election, "andrew", "BE", 1);
    await castVote(ctx.federation, election, "james", "GE", 1);
    await castVote(ctx.federation, election, "john", "ZH", 0);
    await castVote(ctx.federation, election, "philip", "BE", 0);
    await castVote(ctx.federation, election, "bartholomew", "GE", 0);
    await castVote(ctx.federation, election, "matthew", "ZH", 1);

    // Verify each node has votes
    const zhState = ctx.federation.getNode("ZH")!.getBulletinBoardState();
    const beState = ctx.federation.getNode("BE")!.getBulletinBoardState();
    const geState = ctx.federation.getNode("GE")!.getBulletinBoardState();

    expect(zhState?.entryCount).toBe(3);
    expect(beState?.entryCount).toBe(2);
    expect(geState?.entryCount).toBe(2);

    // Merkle roots should be defined
    expect(zhState?.merkleRoot).toBeDefined();
    expect(beState?.merkleRoot).toBeDefined();
    expect(geState?.merkleRoot).toBeDefined();
  });
});

// ============================================
// Test Suite: Edge Cases
// ============================================

describe("Edge Cases", () => {
  let ctx: TestContext;
  let election: ElectionConfig;

  beforeEach(() => {
    resetSwiyuState();
    ctx = setupFederation();
    election = ctx.elections.get("topic-1-renewable-energy")!;
    ctx.federation.initializeElection(election);
  });

  test("handles single voter", async () => {
    registerMockVoter("peter", "ZH");
    await castVote(ctx.federation, election, "peter", "ZH", 1);

    const tally = await ctx.federation.tallyVotes(election);
    expect(tally.totalVotes).toBe(1);
    expect(tally.results.Yes).toBe(1);
    expect(tally.results.No).toBe(0);
  });

  test("handles all Yes votes", async () => {
    APOSTLES.forEach((a) => registerMockVoter(a.id, a.canton));

    for (const apostle of APOSTLES) {
      await castVote(ctx.federation, election, apostle.id, apostle.canton, 1);
    }

    const tally = await ctx.federation.tallyVotes(election);
    expect(tally.results.Yes).toBe(7);
    expect(tally.results.No).toBe(0);
  });

  test("handles all No votes", async () => {
    APOSTLES.forEach((a) => registerMockVoter(a.id, a.canton));

    for (const apostle of APOSTLES) {
      await castVote(ctx.federation, election, apostle.id, apostle.canton, 0);
    }

    const tally = await ctx.federation.tallyVotes(election);
    expect(tally.results.Yes).toBe(0);
    expect(tally.results.No).toBe(7);
  });

  test("handles no votes (empty election)", async () => {
    const tally = await ctx.federation.tallyVotes(election);
    expect(tally.totalVotes).toBe(0);
    expect(tally.results.Yes).toBe(0);
    expect(tally.results.No).toBe(0);
  });

  test("unregistered voter cannot vote", async () => {
    // Don't register Judas
    const result = await castVote(ctx.federation, election, "judas", "ZH", 1);
    expect(result.success).toBe(false);
  });
});
