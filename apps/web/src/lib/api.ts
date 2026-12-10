import { createORPCClient, ORPCError } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { LedgerEntry, Procedures } from "@/bindings";
import { apiUrl, rpcUrl } from "@/config";

/** Typed client for apps/server. The types are generated from the Rust router: `cargo test -p swissvote-server`. */
export const api: Procedures = createORPCClient(new RPCLink({ url: rpcUrl }));

/** An error the server defined (code and human-readable message), or null for network and unexpected errors. */
export function serverError(error: unknown): { code: string; message: string } | null {
  return error instanceof ORPCError && error.defined ? { code: String(error.code), message: error.message } : null;
}

/** SSE payload of `GET /api/election/events` (`ElectionEvent` in apps/server/src/api.rs). Turnout only, never results. */
export type ElectionEvent =
  { type: "ballot"; entry: LedgerEntry } | { type: "closed"; closedAt: number } | { type: "reset"; id: string };

/**
 * Opens the live ledger feed (server-sent events). Resolves once connected; the iterator ends when the server
 * closes the stream, and the caller reconnects and resyncs. Read with fetch rather than EventSource, whose own
 * reconnects would skip the resync.
 */
export async function openElectionEvents(signal: AbortSignal): Promise<AsyncIterable<ElectionEvent>> {
  const res = await fetch(`${apiUrl}/election/events`, { signal, headers: { accept: "text/event-stream" } });
  if (!res.ok || !res.body) throw new Error(`events: HTTP ${res.status}`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  return {
    async *[Symbol.asyncIterator]() {
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        buffer += value.replaceAll("\r\n", "\n");
        for (let end = buffer.indexOf("\n\n"); end >= 0; end = buffer.indexOf("\n\n")) {
          const data = buffer
            .slice(0, end)
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          buffer = buffer.slice(end + 2);
          if (data) yield JSON.parse(data) as ElectionEvent;
        }
      }
    },
  };
}
