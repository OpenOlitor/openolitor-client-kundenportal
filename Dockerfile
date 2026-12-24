# ---------------------------------------------------------------------------
# Build stage: Vite production build (tsc + vite build)
# ---------------------------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---------------------------------------------------------------------------
# Serve stage: static files on nginx (legacy deployment model, docs 02 §2.9)
# ---------------------------------------------------------------------------
FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

# Runtime config (window.getConfig) — per-deployment override:
#   docker run -v ./config.js:/usr/share/nginx/html/config.js:ro …
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://localhost/ >/dev/null 2>&1 || exit 1
