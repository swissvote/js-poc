import { beforeAll, expect, test } from "bun:test";
import {
  ALGORITHM,
  friendlyId,
  generateKeyPair,
  makeElection,
  OPTIONS,
  ready,
  receipt,
  sealBallot,
  tally,
  truncateMiddle,
  voterHash,
} from "./index";

// The browser fetches the module; under bun we hand over the bytes.
beforeAll(async () => {
  await ready(await Bun.file(new URL("../pkg/swissvote_protocol_bg.wasm", import.meta.url)).arrayBuffer());
});

test("seal in WebAssembly, tally in WebAssembly", async () => {
  const { publicKey, secretKey } = await generateKeyPair();
  const election = await makeElection("Test", publicKey);
  expect(election.fingerprint).toMatch(/^([0-9A-F]{4} ){7}[0-9A-F]{4}$/);

  const votes = ["A", "B", "A", "C", "A"];
  const ballots = await Promise.all(votes.map((v, i) => sealBallot(election, `voter-${i}`, v)));
  const result = await tally(
    secretKey,
    ballots.map((b) => b.ciphertext),
  );
  expect(result).toMatchObject({ tally: { A: 3, B: 1, C: 1 }, n: 5, invalid: 0 });
});

test("ballots are randomised and a foreign key's ballot is invalid", async () => {
  const mine = await generateKeyPair();
  const other = await makeElection("Other", (await generateKeyPair()).publicKey);
  const election = await makeElection("Test", mine.publicKey);
  const [a, b] = await Promise.all([sealBallot(election, "x", "A"), sealBallot(election, "x", "A")]);
  expect(a.ciphertext).not.toBe(b.ciphertext);
  expect(a.voterHash).toBe(b.voterHash);
  const foreign = await sealBallot(other, "y", "B");
  const result = await tally(mine.secretKey, [a.ciphertext, foreign.ciphertext, "garbage"]);
  expect(result).toMatchObject({ n: 3, invalid: 2, tally: { A: 1, B: 0, C: 0 } });
});

test("unknown options are refused at sealing time", async () => {
  const election = await makeElection("Test", (await generateKeyPair()).publicKey);
  expect(sealBallot(election, "x", "D")).rejects.toThrow("unknown option");
});

test("digests match the Rust implementation", async () => {
  const abc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  expect(await voterHash(" abc ")).toBe(abc);
  expect(await receipt("YWJj")).toBe(abc);
});

test("helpers", () => {
  expect(OPTIONS.map((o) => o.id)).toEqual(["A", "B", "C"]);
  expect(ALGORITHM).toContain("ristretto255");
  expect(truncateMiddle("abcdefghijklmnop", 3)).toBe("abc…nop");
  expect(friendlyId(8)).toMatch(/^([bcdfghjklmnprstvz][aeiou]){4}$/);
});
