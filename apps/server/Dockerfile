# Build from the repo root: docker build -f apps/server/Dockerfile .
FROM oven/bun:1.4.5-alpine AS build
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile --filter @swissvote/server \
 && bun build apps/server/src/index.ts --target=bun --minify --outfile=/out/server.js

FROM oven/bun:1.4.5-alpine
# Links the GHCR package to this repo on first push, so the workflow token may write to it
LABEL org.opencontainers.image.source=https://github.com/swissvote/js-poc
ARG GIT_SHA
ARG GIT_VERSION
ENV GIT_SHA=$GIT_SHA GIT_VERSION=$GIT_VERSION PORT=8080
WORKDIR /app
COPY --from=build /out/server.js .
USER bun
EXPOSE 8080
CMD ["bun", "server.js"]
