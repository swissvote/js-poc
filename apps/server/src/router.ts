import { timingSafeEqual } from "node:crypto";
import { EventPublisher, implement } from "@orpc/server";
import {
  base64ToBytes,
  type ElectionEvent,
  type ElectionInfo,
  exportPublicKey,
  generateHmacKey,
  generateKeyPair,
  hmacSha256,
  type LedgerEntry,
  sha256,
  type TallyResult,
  tally,
} from "@swissvote/protocol";
import { contract } from "@swissvote/protocol/contract";

interface Election {
  id: string;
  title: string;
  keys: CryptoKeyPair;
  publicKey: string;
  /** Per-election secret: voter tags are unlinkable across elections and to the raw voter digest. */
  tagKey: CryptoKey;
  openedAt: number;
  closedAt: number | null;
  ledger: LedgerEntry[];
  tags: Set<string>;
  result: Promise<TallyResult> | null;
}

async function newElection(title: string): Promise<Election> {
  const [keys, tagKey] = await Promise.all([generateKeyPair(), generateHmacKey()]);
  return {
    id: crypto.randomUUID(),
    title,
    keys,
    publicKey: await exportPublicKey(keys.publicKey),
    tagKey,
    openedAt: Date.now(),
    closedAt: null,
    ledger: [],
    tags: new Set(),
    result: null,
  };
}

const sameSecret = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

export interface RouterOptions {
  title: string;
  /** Trustee token for close/reset. Unset = demo mode: anyone may close the polls. */
  adminToken?: string;
}

export async function createRouter({ title, adminToken }: RouterOptions) {
  let election = await newElection(title);
  const events = new EventPublisher<{ event: ElectionEvent }>();
  const os = implement(contract);

  const info = (): ElectionInfo => ({
    id: election.id,
    title: election.title,
    publicKey: election.publicKey,
    status: election.closedAt === null ? "open" : "closed",
    openedAt: election.openedAt,
    closedAt: election.closedAt,
    turnout: election.ledger.length,
  });

  const isTrustee = (token?: string) => !adminToken || (token !== undefined && sameSecret(token, adminToken));

  const router = os.router({
    election: {
      get: os.election.get.handler(() => info()),

      close: os.election.close.handler(async ({ input, errors }) => {
        if (!isTrustee(input.token)) throw errors.UNAUTHORIZED();
        if (election.closedAt !== null) throw errors.ELECTION_CLOSED();
        // Close synchronously, before any await, so no ballot can slip in during the tally.
        election.closedAt = Date.now();
        election.result = tally(
          election.keys.privateKey,
          election.ledger.map((e) => base64ToBytes(e.ciphertext)),
        );
        events.publish("event", { type: "closed", closedAt: election.closedAt });
        return election.result;
      }),

      reset: os.election.reset.handler(async ({ input, errors }) => {
        if (!isTrustee(input.token)) throw errors.UNAUTHORIZED();
        election = await newElection(input.title ?? title);
        events.publish("event", { type: "reset", id: election.id });
        return info();
      }),

      events: os.election.events.handler(async function* ({ signal }) {
        for await (const event of events.subscribe("event", { signal })) yield event;
      }),
    },

    ballots: {
      cast: os.ballots.cast.handler(async ({ input, errors }) => {
        const target = election;
        if (input.electionId !== target.id) throw errors.WRONG_ELECTION();
        if (target.closedAt !== null) throw errors.ELECTION_CLOSED();

        const [voterTag, receipt] = await Promise.all([
          hmacSha256(target.tagKey, input.voterHash),
          sha256(base64ToBytes(input.ciphertext)),
        ]);

        // Re-check after the await: everything below is synchronous, so checks and append are atomic.
        if (election !== target) throw errors.WRONG_ELECTION();
        if (target.closedAt !== null) throw errors.ELECTION_CLOSED();
        if (target.tags.has(voterTag)) throw errors.ALREADY_VOTED();

        const entry: LedgerEntry = {
          seq: target.ledger.length + 1,
          voterTag,
          ciphertext: input.ciphertext,
          castAt: Date.now(),
        };
        target.tags.add(voterTag);
        target.ledger.push(entry);
        events.publish("event", { type: "ballot", entry });
        return { ...entry, receipt };
      }),
    },

    ledger: {
      list: os.ledger.list.handler(({ input }) => ({
        electionId: election.id,
        entries: election.ledger.slice(input.after),
      })),
    },

    results: {
      get: os.results.get.handler(async ({ errors }) => {
        if (!election.result) throw errors.ELECTION_OPEN();
        return election.result;
      }),
    },
  });

  return { router, info };
}

export type Router = Awaited<ReturnType<typeof createRouter>>["router"];
