# syntax=docker/dockerfile:1
#
# Homelab XP — production image (Next.js standalone server, ~node + app only).
#
#   docker compose up -d --build
#
# Runtime data (services edited from "Add or Remove Programs", uploaded icons)
# lives in /app/data: mount a volume there (see docker-compose.yml).

ARG NODE_VERSION=24

# --- 1. Dependencies (cached as long as package*.json don't change) ----------
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

# --- 2. Build -----------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# --- 3. Runtime: only the standalone server, static files and public/ --------
FROM node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATA_DIR=/app/data

# Unprivileged user with a fixed UID/GID (1001), so a bind-mounted data folder
# can be prepared on the host with: chown -R 1001:1001 ./data
RUN addgroup -S -g 1001 app \
 && adduser -S -D -H -u 1001 -G app app \
 && mkdir -p /app/data \
 && chown app:app /app/data

COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public

USER app
VOLUME /app/data
EXPOSE 3000

# Cheap static route: tells Docker (and `docker ps`) whether the server answers.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/manifest.webmanifest || exit 1

CMD ["node", "server.js"]
