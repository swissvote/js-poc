# syntax=docker/dockerfile:1.7
# Build from the repo root: docker build -f apps/server/Dockerfile .
FROM rust:1-alpine AS build
RUN apk add --no-cache musl-dev
WORKDIR /repo
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
COPY apps/server/Cargo.toml ./apps/server/Cargo.toml
COPY apps/server/src ./apps/server/src
COPY apps/server/tests ./apps/server/tests
# musl: one static binary, no libc needed at runtime
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/repo/target \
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
