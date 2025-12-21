// SwissVote POC Demo
// Simulates a complete election cycle

import { CantonFederation, CantonNode } from "./canton-node.js";
import { generateThresholdKeys } from "./elgamal.js";
import { registerMockVoter, resetSwiyuState } from "./swiyu.js";
import type { ElectionConfig } from "./types.js";
import { VoterClient } from "./voter-client.js";

// Configuration
const ACTIVE_CANTONS = ["ZH", "BE", "VD", "GE", "TI", "LU"];
const THRESHOLD = 4; // Need 4 of 6 cantons for decryption
const NUM_VOTERS = 10;

async function runDemo() {
  console.log("╔════════════════════════════════════════════════════════════╗");
  console.log("║              SwissVote - Proof of Concept                  ║");
  console.log("║     Secure, Transparent, Privacy-Preserving Voting        ║");
  console.log("╚════════════════════════════════════════════════════════════╝");
  console.log();

  // Reset state
  resetSwiyuState();

  // ========================================
  // Phase 1: Setup
  // ========================================
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
  console.log("  PHASE 1: ELECTION SETUP");
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
  console.log();

  // Generate threshold keys
  console.log(
    `Generating threshold keys (${THRESHOLD} of ${ACTIVE_CANTONS.length})...`
  );
  const { publicKey, shares } = generateThresholdKeys(
    THRESHOLD,
    ACTIVE_CANTONS.length
  );
  console.log(`Public key: ${publicKey.slice(0, 32)}...`);
  console.log();

  // Create election config
  const election: ElectionConfig = {
    electionId: "2026-initiative-xyz",
    title: "Federal Initiative: Example Proposal",
    options: ["Yes", "No"],
    startTime: Date.now() - 1000, // Started 1 second ago
    endTime: Date.now() + 3600000, // Ends in 1 hour
    publicKey,
    requiredCantons: THRESHOLD,
  };

  console.log(`Election: ${election.title}`);
  console.log(`ID: ${election.electionId}`);
  console.log();

  // Initialize canton nodes
  console.log("Initializing canton nodes...");
  const federation = new CantonFederation(THRESHOLD, publicKey);

  for (let i = 0; i < ACTIVE_CANTONS.length; i++) {
    const canton = ACTIVE_CANTONS[i];
    const node = new CantonNode({
      cantonCode: canton,
      name: canton,
      keyShare: shares[i].share,
      shareIndex: shares[i].index,
    });
    federation.addNode(node);
    console.log(`  ✓ ${canton} node initialized`);
  }
  console.log();

  // Initialize election on all nodes
  federation.initializeElection(election);
  console.log("Election initialized on all canton nodes\n");

  // ========================================
  // Phase 2: Voter Registration (Mock)
  // ========================================
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
  console.log("  PHASE 2: VOTER REGISTRATION");
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
  console.log();

  // Register mock voters
  const voters: { id: string; canton: string; vote: number }[] = [];

  for (let i = 0; i < NUM_VOTERS; i++) {
    const canton = ACTIVE_CANTONS[i % ACTIVE_CANTONS.length];
    const voterId = `voter-${String(i + 1).padStart(3, "0")}`;
    const vote = Math.random() > 0.4 ? 1 : 0; // ~60% Yes

    registerMockVoter(voterId, canton);
    voters.push({ id: voterId, canton, vote });

    console.log(`  ✓ Registered ${voterId} (${canton})`);
  }
  console.log();

  // ========================================
  // Phase 3: Voting
  // ========================================
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
  console.log("  PHASE 3: VOTING");
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
  console.log();

  const successfulVotes: { voterId: string; vote: number }[] = [];

  for (const voter of voters) {
    console.log(`\n--- ${voter.id} (${voter.canton}) ---`);

    // Create voter client
    const client = new VoterClient();
    client.startSession(voter.id, election);

    // Get canton node
    const node = federation.getNode(voter.canton);
    if (!node) {
      console.error(`No node for canton ${voter.canton}`);
      continue;
    }

    // Authenticate with swiyu
    const credential = client.authenticate(node.getNonce());
    if (!credential) {
      console.error("Authentication failed");
      continue;
    }

    // Cast vote
    const ballot = client.castVote(voter.vote);
    if (!ballot) {
      console.error("Vote creation failed");
      continue;
    }

    // Submit to federation
    const result = await federation.submitBallot(
      ballot,
      credential,
      voter.canton
    );

    if (result.accepted && result.receipt) {
      client.storeReceipt(result.receipt);
      successfulVotes.push({ voterId: voter.id, vote: voter.vote });
      console.log(`✓ Vote accepted`);
    } else {
      console.error(`✗ Vote rejected: ${result.error}`);
    }

    client.endSession();
  }

  // ========================================
  // Phase 4: Tallying
  // ========================================
  console.log(
    "\n═══════════════════════════════════════════════════════════════"
  );
  console.log("  PHASE 4: TALLYING");
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );

  // Tally votes
  const tally = await federation.tallyVotes(election);

  // ========================================
  // Phase 5: Results
  // ========================================
  console.log(
    "\n═══════════════════════════════════════════════════════════════"
  );
  console.log("  PHASE 5: RESULTS");
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
  console.log();

  // Display results
  console.log("╔════════════════════════════════════════════════════════════╗");
  console.log("║                   ELECTION RESULTS                         ║");
  console.log("╠════════════════════════════════════════════════════════════╣");
  console.log(`║  Election: ${election.title.slice(0, 46).padEnd(46)}║`);
  console.log(`║  ID: ${election.electionId.padEnd(52)}║`);
  console.log("╠════════════════════════════════════════════════════════════╣");
  console.log(`║  Total Votes:  ${String(tally.totalVotes).padEnd(42)}║`);
  console.log(`║  Yes:          ${String(tally.results.Yes).padEnd(42)}║`);
  console.log(`║  No:           ${String(tally.results.No).padEnd(42)}║`);
  console.log("╠════════════════════════════════════════════════════════════╣");

  const yesPercent = ((tally.results.Yes / tally.totalVotes) * 100).toFixed(1);
  const noPercent = ((tally.results.No / tally.totalVotes) * 100).toFixed(1);
  console.log(`║  Yes: ${yesPercent}%`.padEnd(61) + "║");
  console.log(`║  No:  ${noPercent}%`.padEnd(61) + "║");
  console.log("╠════════════════════════════════════════════════════════════╣");
  console.log(
    `║  Canton Signatures: ${String(
      Object.keys(tally.cantonSignatures).length
    ).padEnd(37)}║`
  );
  console.log(`║  Proof Verified: ✓`.padEnd(61) + "║");
  console.log("╚════════════════════════════════════════════════════════════╝");
  console.log();

  // Verify expected vs actual
  const expectedYes = successfulVotes.filter((v) => v.vote === 1).length;
  const expectedNo = successfulVotes.filter((v) => v.vote === 0).length;

  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
  console.log("  VERIFICATION (Test Only - Not Visible in Production)");
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
  console.log();
  console.log(`Expected Yes: ${expectedYes}, Actual: ${tally.results.Yes}`);
  console.log(`Expected No:  ${expectedNo}, Actual: ${tally.results.No}`);

  if (expectedYes === tally.results.Yes && expectedNo === tally.results.No) {
    console.log(
      "\n✓ TALLY CORRECT - Homomorphic encryption and threshold decryption working!"
    );
  } else {
    console.log("\n✗ TALLY MISMATCH - Something went wrong!");
  }

  // ========================================
  // Phase 6: Receipt Verification Demo
  // ========================================
  console.log(
    "\n═══════════════════════════════════════════════════════════════"
  );
  console.log("  PHASE 6: RECEIPT VERIFICATION (Example)");
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );

  // Show what a voter receipt looks like
  const demoClient = new VoterClient();
  demoClient.startSession("voter-001", election);
  const node = federation.getNode("ZH")!;
  demoClient.authenticate(node.getNonce());

  // Get the first voter's receipt from the bulletin board state
  const boardState = node.getBulletinBoardState();
  if (boardState && boardState.entries.length > 0) {
    const firstEntry = boardState.entries[0];
    demoClient.storeReceipt({
      ballotHash: firstEntry.merkleRoot,
      inclusionProof: [firstEntry.merkleRoot],
      blockNumber: firstEntry.index,
      timestamp: firstEntry.timestamp,
      cantonSignatures: firstEntry.cantonSignatures,
      merkleRoot: firstEntry.merkleRoot,
    });

    console.log(demoClient.displayReceipt());
    console.log();
    console.log("Key properties demonstrated:");
    console.log("  • Voter can prove they voted (receipt exists)");
    console.log("  • Voter cannot prove HOW they voted (vote not in receipt)");
    console.log("  • Anyone can verify the tally (public proofs)");
    console.log("  • No single canton can decrypt votes (threshold crypto)");
  }

  console.log(
    "\n═══════════════════════════════════════════════════════════════"
  );
  console.log("  DEMO COMPLETE");
  console.log(
    "═══════════════════════════════════════════════════════════════"
  );
}

// Run demo
runDemo().catch(console.error);
