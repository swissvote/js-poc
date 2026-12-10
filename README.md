# SwissVote

Prove you voted, never how. Proof-of-concept code for end-to-end encrypted voting in Switzerland.

| Path                | What                                                                                                 |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| `crates/protocol`   | The ballot protocol in Rust: exponential ElGamal over ristretto255, voter digests, HMAC tags, tally. |
| `apps/server`       | The tally server in Rust (axum, orpc-rs). Stores ciphertexts only; decrypts one total per option.    |
| `packages/protocol` | `crates/protocol` compiled to WebAssembly, with a typed wrapper for the browser.                     |
| `apps/web`          | The voting app: React 19, Vite, Tailwind 4, shadcn/ui. Simulation and live modes.                    |

The browser seals ballots with the same Rust code the server tallies with.

## Protocol

A ballot is one ElGamal ciphertext per option, encrypting 1 for the chosen option and 0 for the others. Ciphertexts
add up: while the polls are open the server stores them and never decrypts; at close it adds every ballot slot by slot
and decrypts one total per option.

Until ballots carry zero-knowledge validity proofs (#8), nothing proves a ciphertext encrypts a well-formed vote, so
the trustee also decrypts each ballot at close to drop malformed ones. After #8 that check becomes proof verification
and only totals are ever decrypted. Key generation is still a single trustee (#9 makes it distributed).

## Develop

Requires [Bun](https://bun.sh) 1.4.5, a Rust toolchain with the `wasm32-unknown-unknown` target
(`rustup target add wasm32-unknown-unknown`) and [wasm-pack](https://github.com/rustwasm/wasm-pack).

```sh
bun install
bun run dev         # builds the WebAssembly package, then web on http://localhost:5173 + server on :8080
bun run wasm        # rebuild packages/protocol/pkg after changing crates/protocol
bun run test        # cargo test --workspace, then the WebAssembly package under bun
bun check           # type check (Bun's built-in tsc-compatible checker; needs `bun run wasm` first)
bun fmt             # format TypeScript (`bun fmt --check` in CI); cargo fmt for Rust
cargo clippy --all-targets -- -D warnings
bun run build
```

`apps/web/src/bindings.ts` is generated from the Rust router by `cargo test -p swissvote-server`: commit it, never
edit it. CI fails when it is stale.

Build caching: CI wraps rustc in [sccache](https://github.com/mozilla/sccache) (GitHub Actions cache) on top of
`Swatinem/rust-cache`; the server image compiles dependencies in a separate cargo-chef layer kept in the Actions
cache. Locally, `cargo install sccache` and `export RUSTC_WRAPPER=sccache` shares compiled crates across checkouts.

Add shadcn components from `apps/web`: `bunx shadcn@latest add <name>`.

## Tally server API

One router (`apps/server/src/api.rs`), served twice: oRPC at `/rpc` for the web app's typed client, and REST at
`/api`. Docs at http://localhost:8080/api/docs (OpenAPI: `/api/openapi.json`).

| Route                       | What                                                       |
| --------------------------- | ---------------------------------------------------------- |
| `GET  /api/election`        | Election info: public key, status, turnout                 |
| `POST /api/ballots`         | Cast a sealed ballot → receipt, `409` double vote / closed |
| `GET  /api/ledger`          | The public bulletin board (ciphertexts + HMAC voter tags)  |
| `GET  /api/election/events` | SSE stream of ledger events: turnout only, never results   |
| `POST /api/election/close`  | Trustee: close the polls, add up and decrypt the totals    |
| `GET  /api/results`         | Final tally, `409` while the polls are open                |
| `POST /api/election/reset`  | Trustee: new election, fresh keys                          |

Set `ADMIN_TOKEN` to require a trustee token for close/reset (unset = demo mode). Other settings: `PORT` (8080),
`ELECTION_TITLE`, `CORS_ORIGIN` (any), `RUST_LOG`.

The server image is a single static binary on distroless: about 6 MB.

## Release

Pushing a `v*` tag deploys the web app to GitHub Pages and publishes the server image to
`ghcr.io/<owner>/<repo>/server`. The Pages build sets `VITE_ENABLE_LIVE=false`: there is no tally server behind it,
so only the in-browser simulation ships.

## Feature flags

| Variable           | Default | Effect                                                                        |
| ------------------ | ------- | ----------------------------------------------------------------------------- |
| `VITE_ENABLE_LIVE` | `true`  | `false` removes the Live election page, its route and its code from the build |
| `VITE_SERVER_URL`  | origin  | Tally server origin (the app calls `<origin>/rpc` and `<origin>/api`)         |

## History

The tally server was merged in from `swissvote/ws-server` with its full history (`git log -- apps/server`), then
rewritten in Rust. The landing page and whitepaper live in [`swissvote/landing-page`](https://github.com/swissvote/landing-page).
