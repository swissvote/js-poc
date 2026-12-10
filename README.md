# SwissVote

Prove you voted, never how. Proof-of-concept code for end-to-end encrypted voting in Switzerland.

| Path                | What                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------- |
| `apps/web`          | The voting app: React 19, Vite, Tailwind 4, shadcn/ui. Simulation and live modes.           |
| `apps/server`       | The tally server: oRPC REST API on Bun. Stores ciphertexts only; decrypts once at close.    |
| `packages/protocol` | Shared protocol: WebCrypto (RSA-OAEP, SHA-256, HMAC), ballot sealing, tally, oRPC contract. |

## Develop

Requires [Bun](https://bun.sh) 1.4.5.

```sh
bun install
bun run dev         # web on http://localhost:5173 + tally server on :8080 (proxied at /api)
bun run test        # protocol + server tests
bun check           # type check every package (Bun's built-in tsc-compatible checker)
bun fmt             # format (Bun's built-in formatter; `bun fmt --check` in CI)
bun run build
```

Add shadcn components from `apps/web`: `bunx shadcn@latest add <name>`.

## Tally server API

REST, generated from the shared contract in `packages/protocol/src/contract.ts`. Docs at
http://localhost:8080/api/docs (OpenAPI: `/api/openapi.json`).

| Route                       | What                                                             |
| --------------------------- | ---------------------------------------------------------------- |
| `GET  /api/election`        | Election info: public key, status, turnout                       |
| `POST /api/ballots`         | Cast a sealed ballot → `201` receipt, `409` double vote / closed |
| `GET  /api/ledger`          | The public bulletin board (ciphertexts + HMAC voter tags)        |
| `GET  /api/election/events` | SSE stream of ledger events: turnout only, never results         |
| `POST /api/election/close`  | Trustee: close the polls, decrypt and count once                 |
| `GET  /api/results`         | Final tally, `409` while the polls are open                      |
| `POST /api/election/reset`  | Trustee: new election, fresh keys                                |

Set `ADMIN_TOKEN` to require a trustee token for close/reset (unset = demo mode).

## Release

Pushing a `v*` tag deploys the web app to GitHub Pages and publishes the server image to
`ghcr.io/<owner>/<repo>/server`. The Pages build sets `VITE_ENABLE_LIVE=false`: there is no tally server behind it,
so only the in-browser simulation ships.

## Feature flags

| Variable           | Default | Effect                                                                        |
| ------------------ | ------- | ----------------------------------------------------------------------------- |
| `VITE_ENABLE_LIVE` | `true`  | `false` removes the Live election page, its route and its code from the build |
| `VITE_API_URL`     | `/api`  | Tally server base URL                                                         |

## History

The tally server was merged in from `swissvote/ws-server` with its full history (`git log -- apps/server`). The
landing page and whitepaper live in [`swissvote/landing-page`](https://github.com/swissvote/landing-page).
