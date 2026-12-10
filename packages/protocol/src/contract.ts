/**
 * The tally server's REST contract (oRPC, served as OpenAPI).
 *
 * Phases: while the election is OPEN the server only stores ciphertexts; nothing is decrypted.
 * The trustee CLOSES the polls, which decrypts the whole ledger once and freezes the result.
 */
import { eventIterator, oc } from "@orpc/contract";
import { z } from "zod";

const hex64 = z.string().regex(/^[0-9a-f]{64}$/, "64 lowercase hex chars");
// RSA-2048 ciphertext = 256 bytes = 344 base64 chars
const ciphertext = z
  .string()
  .regex(/^[A-Za-z0-9+/]{342}==$|^[A-Za-z0-9+/]{343}=$|^[A-Za-z0-9+/]{344}$/, "base64 RSA-2048 ciphertext");

export const ElectionStatus = z.enum(["open", "closed"]);

export const ElectionInfo = z.object({
  id: z.string().describe("Changes whenever a new election is started"),
  title: z.string(),
  publicKey: z.string().describe("Base64 SPKI, RSA-OAEP 2048 / SHA-256"),
  status: ElectionStatus,
  openedAt: z.number(),
  closedAt: z.number().nullable(),
  turnout: z.number().int(),
});

export const LedgerEntry = z.object({
  seq: z.number().int().positive(),
  voterTag: hex64.describe("HMAC-SHA256(server secret, voter digest): unlinkable to the voter id without the secret"),
  ciphertext,
  castAt: z.number(),
});

export const Receipt = LedgerEntry.extend({
  receipt: hex64.describe("SHA-256 of the ciphertext: look it up in the ledger to verify inclusion"),
});

export const TallyResult = z.object({
  tally: z.record(z.string(), z.number().int()),
  n: z.number().int(),
  invalid: z.number().int().describe("Ballots that failed to decrypt or named no valid option"),
  dt: z.number().describe("Milliseconds spent decrypting and counting"),
});

export const ElectionEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ballot"), entry: LedgerEntry }),
  z.object({ type: z.literal("closed"), closedAt: z.number() }),
  z.object({ type: z.literal("reset"), id: z.string() }),
]);

const admin = z.object({ token: z.string().optional() });

export const contract = {
  election: {
    get: oc
      .route({ method: "GET", path: "/election", summary: "Current election", tags: ["Election"] })
      .output(ElectionInfo),

    close: oc
      .route({
        method: "POST",
        path: "/election/close",
        summary: "Close the polls and tally (trustee)",
        tags: ["Trustee"],
      })
      .input(admin)
      .output(TallyResult)
      .errors({
        UNAUTHORIZED: { status: 401, message: "Trustee token required." },
        ELECTION_CLOSED: { status: 409, message: "The polls are already closed." },
      }),

    reset: oc
      .route({
        method: "POST",
        path: "/election/reset",
        summary: "Start a new election with a fresh key (trustee)",
        tags: ["Trustee"],
      })
      .input(admin.extend({ title: z.string().min(1).max(120).optional() }))
      .output(ElectionInfo)
      .errors({ UNAUTHORIZED: { status: 401, message: "Trustee token required." } }),

    events: oc
      .route({
        method: "GET",
        path: "/election/events",
        summary: "Live ledger events (SSE). Turnout only, never results.",
        tags: ["Election"],
      })
      .output(eventIterator(ElectionEvent)),
  },

  ballots: {
    cast: oc
      .route({
        method: "POST",
        path: "/ballots",
        successStatus: 201,
        summary: "Cast a sealed ballot",
        tags: ["Ballots"],
      })
      .input(z.object({ electionId: z.string(), voterHash: hex64, ciphertext }))
      .output(Receipt)
      .errors({
        ALREADY_VOTED: { status: 409, message: "This voter has already cast a ballot." },
        ELECTION_CLOSED: { status: 409, message: "The polls are closed." },
        WRONG_ELECTION: { status: 409, message: "The ballot was sealed for a different election." },
      }),
  },

  ledger: {
    list: oc
      .route({ method: "GET", path: "/ledger", summary: "The public bulletin board", tags: ["Ledger"] })
      .input(z.object({ after: z.coerce.number().int().nonnegative().default(0) }))
      .output(z.object({ electionId: z.string(), entries: z.array(LedgerEntry) })),
  },

  results: {
    get: oc
      .route({
        method: "GET",
        path: "/results",
        summary: "Final tally, available once the polls close",
        tags: ["Results"],
      })
      .output(TallyResult)
      .errors({ ELECTION_OPEN: { status: 409, message: "Results are sealed until the polls close." } }),
  },
};

export type Contract = typeof contract;
export type ElectionInfo = z.infer<typeof ElectionInfo>;
export type LedgerEntry = z.infer<typeof LedgerEntry>;
export type Receipt = z.infer<typeof Receipt>;
export type ElectionEvent = z.infer<typeof ElectionEvent>;
export type TallyResult = z.infer<typeof TallyResult>;
