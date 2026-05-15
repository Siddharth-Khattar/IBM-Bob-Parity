# syntax=docker/dockerfile:1.9
# ABOUTME: Multi-stage build for the React SPA. Runtime is nginx-unprivileged, Cloud Run friendly.
# ABOUTME: Uses BuildKit cache mounts + bind mounts so lockfiles stay out of image layers and bun caches persist across builds.

ARG BUN_VERSION=1.3.13

###############################################################################
# Stage 1 — deps: install node modules into a cacheable layer                 #
# Bind-mounting package.json + lockfile keeps them out of any image layer,    #
# and the bun install cache mount (stable id) persists across local + CI.     #
###############################################################################
FROM oven/bun:${BUN_VERSION}-alpine AS deps

WORKDIR /app
RUN --mount=type=cache,id=app-bun-cache,target=/root/.bun/install/cache \
    --mount=type=bind,source=package.json,target=package.json \
    --mount=type=bind,source=bun.lock,target=bun.lock \
    --mount=type=bind,source=frontend/package.json,target=frontend/package.json \
    --mount=type=bind,source=shared/package.json,target=shared/package.json \
    bun install --frozen-lockfile

###############################################################################
# Stage 2 — build: produce the static bundle                                  #
###############################################################################
FROM oven/bun:${BUN_VERSION}-alpine AS build

WORKDIR /workspace
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/frontend/node_modules ./frontend/node_modules
COPY --from=deps /app/shared/node_modules ./shared/node_modules
COPY package.json bun.lock ./
COPY frontend ./frontend
COPY shared ./shared

# VITE_API_BASE_URL is read at build time (Vite inlines import.meta.env.*).
ARG VITE_API_BASE_URL=
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN bun run --cwd frontend build

###############################################################################
# Stage 3 — runtime: unprivileged nginx serving the built assets              #
###############################################################################
FROM nginxinc/nginx-unprivileged:1.29-alpine AS runtime

ENV PORT=8080

USER root
RUN rm -f /etc/nginx/conf.d/default.conf \
    && mkdir -p /tmp/client_body /tmp/proxy /tmp/fastcgi /tmp/uwsgi /tmp/scgi \
    && chown -R nginx:nginx /tmp/client_body /tmp/proxy /tmp/fastcgi /tmp/uwsgi /tmp/scgi
USER nginx

COPY --chown=nginx:nginx frontend/nginx.conf /etc/nginx/nginx.conf.template
COPY --from=build --chown=nginx:nginx /workspace/frontend/dist /usr/share/nginx/html

EXPOSE 8080

# Render the full nginx config to /tmp at startup so the unprivileged worker can
# bind Cloud Run's injected PORT without having to write under /etc/nginx.
CMD ["sh", "-c", "envsubst '${PORT}' < /etc/nginx/nginx.conf.template > /tmp/nginx.conf && exec nginx -c /tmp/nginx.conf -g 'daemon off;'"]
