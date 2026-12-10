import { createORPCClient } from "@orpc/client";
import type { ContractRouterClient } from "@orpc/contract";
import { OpenAPILink } from "@orpc/openapi-client/fetch";
import { contract } from "@swissvote/protocol/contract";
import { apiUrl } from "@/config";

/** Typed REST client for apps/server, generated from the shared oRPC contract. */
export const api: ContractRouterClient<typeof contract> = createORPCClient(new OpenAPILink(contract, { url: apiUrl }));
