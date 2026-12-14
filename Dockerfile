# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi && \
    npm ci --no-audit
COPY . .
RUN npm run build && npm prune --omit=dev --ignore-scripts --no-audit --offline \
    && rm -rf .next/cache \
    && mkdir /runtime \
    && cp -a package.json package-lock.json node_modules .next public migrations scripts lib next.config.ts tsconfig.json /runtime/

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 MEDIA_ROOT=/data
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates ffmpeg fonts-dejavu-core && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /data && chown node:node /data
COPY --from=build --chown=node:node /runtime/ ./
USER node
EXPOSE 3000
CMD ["sh", "-c", "npm run migrate && exec node node_modules/next/dist/bin/next start --hostname 0.0.0.0"]
