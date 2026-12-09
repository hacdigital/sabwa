
FROM node:20-bookworm-slim AS build

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

# Salin konfigurasi workspace
COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

# Install seluruh dependency workspace
RUN npm install --workspaces --include-workspace-root

# Salin source code API
COPY apps/api apps/api

# Build API dan generate Prisma Client sesuai script proyek
RUN npm run build -w apps/api


# ==============================
# PRODUCTION RUNTIME
# ==============================

FROM node:20-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production

RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

# Salin dependency dari root workspace
COPY --from=build /app/node_modules ./node_modules

# Salin konfigurasi package
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/apps/api/package.json ./apps/api/package.json

# Salin hasil build API
COPY --from=build /app/apps/api/dist ./apps/api/dist

# Salin Prisma schema dan migrations
COPY --from=build /app/apps/api/prisma ./apps/api/prisma

USER node

CMD ["node", "apps/api/dist/src/main.js"]
