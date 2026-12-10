/**
 * SwissVote tally server: REST (OpenAPI) via oRPC.
 *
 * While the polls are open the server stores ciphertexts only and never decrypts. Closing the polls (trustee)
 * decrypts the whole ledger once. State is in memory: a restart is a new election.
 */
import { OpenAPIGenerator } from "@orpc/openapi";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { CORSPlugin } from "@orpc/server/plugins";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import { createRouter } from "./router";

const port = Number(process.env.PORT || 8080);
const version = process.env.GIT_VERSION || "dev";
const adminToken = process.env.ADMIN_TOKEN || undefined;

const { router, info } = await createRouter({
  title: process.env.ELECTION_TITLE || "Federal popular vote · live",
  adminToken,
});

const handler = new OpenAPIHandler(router, {
  plugins: [new CORSPlugin({ origin: process.env.CORS_ORIGIN || "*" })],
});

const spec = await new OpenAPIGenerator({ schemaConverters: [new ZodToJsonSchemaConverter()] }).generate(router, {
  info: { title: "SwissVote tally server", version },
  servers: [{ url: "/api" }],
});

const docs = `<!doctype html><html><head><title>SwissVote API</title><meta charset="utf-8"/></head><body>
<script id="api-reference" data-url="/api/openapi.json"></script>
<script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script></body></html>`;

const server = Bun.serve({
  port,
  idleTimeout: 60, // keep SSE streams alive (oRPC sends keep-alive comments every few seconds)
  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (pathname === "/health") return Response.json({ ok: true, version, election: info() });
    if (pathname === "/api/openapi.json") return Response.json(spec);
    if (pathname === "/api/docs") return new Response(docs, { headers: { "content-type": "text/html" } });

    const { matched, response } = await handler.handle(req, { prefix: "/api", context: {} });
    return matched ? response : new Response("Not found\n", { status: 404 });
  },
});

console.log(`SwissVote tally server ${version} on http://localhost:${server.port}/api  (docs: /api/docs)`);
if (!adminToken) console.warn("ADMIN_TOKEN unset: demo mode, anyone can close or reset the election.");
