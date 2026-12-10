# syntax=docker/dockerfile:1.7
# Build from the repo root: docker build -f apps/server/Dockerfile .
#
# Caching: cargo-chef compiles the dependencies in their own layer, keyed only on
# Cargo.toml/Cargo.lock, so a source-only change skips them. In CI that layer comes
# from the GitHub Actions cache (buildx type=gha); locally from the BuildKit cache.
FROM lukemathwalker/cargo-chef:latest-rust-1-alpine AS chef
RUN apk add --no-cache musl-dev
WORKDIR /repo

FROM chef AS plan
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
COPY apps/server ./apps/server
RUN cargo chef prepare --recipe-path recipe.json

FROM chef AS build
COPY --from=plan /repo/recipe.json recipe.json
RUN --mount=type=cache,target=/usr/local/cargo/registry,sharing=locked \
    cargo chef cook --release --locked -p swissvote-server --recipe-path recipe.json
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
COPY apps/server/Cargo.toml ./apps/server/Cargo.toml
COPY apps/server/src ./apps/server/src
COPY apps/server/tests ./apps/server/tests
# musl: one static binary, no libc needed at runtime
RUN --mount=type=cache,target=/usr/local/cargo/registry,sharing=locked \
    cargo build --release --locked -p swissvote-server \
 && cp target/release/swissvote-server /swissvote-server

FROM gcr.io/distroless/static-debian12:nonroot
# Links the GHCR package to this repo on first push, so the workflow token may write to it
LABEL org.opencontainers.image.source=https://github.com/swissvote/js-poc
ARG GIT_SHA
ARG GIT_VERSION
ENV GIT_SHA=$GIT_SHA GIT_VERSION=$GIT_VERSION PORT=8080 RUST_LOG=info
COPY --from=build /swissvote-server /swissvote-server
EXPOSE 8080
ENTRYPOINT ["/swissvote-server"]
