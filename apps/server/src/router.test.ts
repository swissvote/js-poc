import { describe, expect, test } from "bun:test";
import { ORPCError, safe } from "@orpc/client";
import { createRouterClient } from "@orpc/server";
import { bytesToBase64, makeElection, sealBallot, sha256 } from "@swissvote/protocol";
import { createRouter } from "./router";

async function setup(adminToken?: string) {
  const { router } = await createRouter({ title: "Test vote", adminToken });
  const api = createRouterClient(router);
  const info = await api.election.get();
  const election = await makeElection(info.title, info.publicKey);
  const cast = async (voterId: string, choice: string, electionId = info.id) => {
    const b = await sealBallot(election, voterId, choice);
    return api.ballots.cast({ electionId, voterHash: b.voterHash, ciphertext: bytesToBase64(b.ciphertext) });
  };
  return { api, info, cast };
}

const code = async (p: Promise<unknown>) => {
  const { error } = await safe(p);
  return error instanceof ORPCError ? error.code : error;
};

describe("tally server", () => {
  test("stores ciphertexts, returns a verifiable receipt, hides the voter digest", async () => {
    const { api, cast } = await setup();
    const r = await cast("anna", "A");
    expect(r.seq).toBe(1);
    expect(r.receipt).toBe(await sha256(Uint8Array.from(atob(r.ciphertext), (c) => c.charCodeAt(0)).buffer));
    expect(r.voterTag).not.toBe(await sha256("anna"));

    const { entries } = await api.ledger.list({ after: 0 });
    expect(entries).toHaveLength(1);
    expect(entries[0].ciphertext).toBe(r.ciphertext);
  });

  test("rejects double votes and keeps results sealed while open", async () => {
    const { api, cast } = await setup();
    await cast("anna", "A");
    expect(await code(cast("anna", "B"))).toBe("ALREADY_VOTED");
    expect(await code(api.results.get())).toBe("ELECTION_OPEN");
    expect((await api.election.get()).turnout).toBe(1);
  });

  test("closing tallies once and freezes the ledger", async () => {
    const { api, cast } = await setup();
    await Promise.all([cast("a", "A"), cast("b", "B"), cast("c", "A"), cast("d", "C")]);

    const result = await api.election.close({});
    expect(result).toMatchObject({ n: 4, invalid: 0, tally: { A: 2, B: 1, C: 1 } });
    expect(await api.results.get()).toEqual(result);
    expect(await code(cast("e", "A"))).toBe("ELECTION_CLOSED");
    expect(await code(api.election.close({}))).toBe("ELECTION_CLOSED");
  });

  test("trustee token guards close and reset", async () => {
    const { api, info, cast } = await setup("s3cret");
    expect(await code(api.election.close({}))).toBe("UNAUTHORIZED");
    expect(await code(api.election.close({ token: "nope" }))).toBe("UNAUTHORIZED");

    const next = await api.election.reset({ token: "s3cret", title: "Round 2" });
    expect(next.id).not.toBe(info.id);
    expect(await code(cast("anna", "A", info.id))).toBe("WRONG_ELECTION");
  });

  test("concurrent casts by one voter: exactly one wins", async () => {
    const { api, cast } = await setup();
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => cast("same", "A")));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await api.election.get()).turnout).toBe(1);
  });
});
