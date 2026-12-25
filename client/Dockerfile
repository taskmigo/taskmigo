FROM node:26.15.0-alpine3.24@sha256:5ad993aa6dbdfde1ee44f2e9d3cfba127e9985815965d4269b7ade77b54a8392 AS source

WORKDIR /app

RUN npm install --global pnpm@12.29.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches
COPY packages/auth/package.json ./packages/auth/package.json
COPY packages/config/package.json ./packages/config/package.json
COPY packages/foundation/package.json ./packages/foundation/package.json
COPY packages/shadcn/package.json ./packages/shadcn/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY hosts/web/package.json ./hosts/web/package.json
COPY hosts/authorization/package.json ./hosts/authorization/package.json
RUN pnpm install --frozen-lockfile

COPY . .

FROM source AS build

ARG TASKMIGO_BUILD_REVISION=unknown
ENV TASKMIGO_BUILD_REVISION=${TASKMIGO_BUILD_REVISION}

# CI diagnostics only: "1" keeps payload-free RPC tracing in the browser bundle. Release images never set it.
ARG TASKMIGO_RPC_DIAGNOSTICS=
ENV TASKMIGO_RPC_DIAGNOSTICS=${TASKMIGO_RPC_DIAGNOSTICS}

# The diagnostics image also keeps React's profiler and component names for the E2E render evidence.
RUN if [ "$TASKMIGO_RPC_DIAGNOSTICS" = "1" ]; then \
      pnpm --filter @taskmigo/web exec next build --profile --no-mangling && \
      pnpm --filter @taskmigo/web exec node scripts/check-production-rpc.mjs; \
    else \
      pnpm --filter @taskmigo/web build; \
    fi

FROM alpine:3.24.1@sha256:28bd5fe8b56d1bd048e5babf5b10710ebe0bae67db86916198a6eec434943f8b

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

WORKDIR /app

RUN addgroup -S -g 10001 taskmigo \
    && adduser -S -D -H -u 10001 -G taskmigo taskmigo

COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=build /usr/lib/libatomic.so.1* /usr/lib/
COPY --from=build /usr/lib/libgcc_s.so.1 /usr/lib/libgcc_s.so.1
COPY --from=build /usr/lib/libstdc++.so.6* /usr/lib/
COPY --from=build /usr/local/bin/node /usr/local/bin/node
COPY --from=build --chown=taskmigo:taskmigo /app/hosts/web/.next/standalone ./
COPY --from=build --chown=taskmigo:taskmigo /app/hosts/web/.next/static ./hosts/web/.next/static

USER 10001:10001
RUN node --version
EXPOSE 3000

CMD ["node", "hosts/web/server.js"]
