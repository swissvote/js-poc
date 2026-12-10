import { beforeAll, describe, expect, test } from "bun:test";
import { makeElection, sealBallot, tally } from "./ballot";
import * as C from "./crypto";

let keys: CryptoKeyPair;
beforeAll(async () => {
  keys = await C.generateKeyPair();
});

describe("crypto", () => {
  test("encrypt → decrypt round-trips", async () => {
    const ct = await C.encrypt(keys.publicKey, "B");
    expect(await C.decrypt(keys.privateKey, ct)).toBe("B");
  });

  test("RSA-OAEP is randomized: same plaintext, different ciphertexts", async () => {
    const [a, b] = await Promise.all([C.encrypt(keys.publicKey, "A"), C.encrypt(keys.publicKey, "A")]);
    expect(C.bytesToBase64(a)).not.toBe(C.bytesToBase64(b));
  });

  test("public key survives export / PEM import", async () => {
    const b64 = await C.exportPublicKey(keys.publicKey);
    const pem = `-----BEGIN PUBLIC KEY-----\n${b64.match(/.{1,64}/g)!.join("\n")}\n-----END PUBLIC KEY-----`;
    const imported = await C.importPublicKey(pem);
    expect(await C.decrypt(keys.privateKey, await C.encrypt(imported, "C"))).toBe("C");
  });

  test("base64 helpers are inverse", () => {
    const bytes = new Uint8Array([0, 1, 127, 128, 255]);
    expect(new Uint8Array(C.base64ToBytes(C.bytesToBase64(bytes)))).toEqual(bytes);
  });

  test("sha256 matches known vector", async () => {
    expect(await C.sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  test("truncateMiddle / friendlyId", () => {
    expect(C.truncateMiddle("abcdefghijklmnop", 3)).toBe("abc…nop");
    expect(C.truncateMiddle("short", 3)).toBe("short");
    expect(C.friendlyId(8)).toMatch(/^([bcdfghjklmnprstvz][aeiou]){4}$/);
  });
});

describe("ballot", () => {
  test("seal ballots and tally them", async () => {
    const election = await makeElection("t", await C.exportPublicKey(keys.publicKey));
    expect(election.fingerprint).toMatch(/^([0-9A-F]{4} ){7}[0-9A-F]{4}$/);

    const ballots = await Promise.all(["A", "B", "A", "C", "A"].map((v, i) => sealBallot(election, `voter-${i}`, v)));
    expect(new Set(ballots.map((b) => b.voterHash)).size).toBe(5);

    const r = await tally(
      keys.privateKey,
      ballots.map((b) => b.ciphertext),
    );
    expect(r.n).toBe(5);
    expect(r.tally).toEqual({ A: 3, B: 1, C: 1 });
    expect(r.invalid).toBe(0);
  });

  test("garbage and unknown choices are counted as invalid", async () => {
    const r = await tally(keys.privateKey, [await C.encrypt(keys.publicKey, "Z"), new Uint8Array(256).buffer]);
    expect(r).toMatchObject({ n: 2, invalid: 2, tally: { A: 0, B: 0, C: 0 } });
  });
});

describe("hmac", () => {
  test("is deterministic per key and differs across keys", async () => {
    const [k1, k2] = await Promise.all([C.generateHmacKey(), C.generateHmacKey()]);
    expect(await C.hmacSha256(k1, "x")).toBe(await C.hmacSha256(k1, "x"));
    expect(await C.hmacSha256(k1, "x")).not.toBe(await C.hmacSha256(k2, "x"));
  });
});
