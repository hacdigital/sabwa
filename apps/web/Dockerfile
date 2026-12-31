FROM node:20-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm install --workspaces --include-workspace-root
COPY apps/web apps/web
# API_INTERNAL_URL dibaca saat build (rewrites). Samakan dengan nama layanan di compose.
ARG API_INTERNAL_URL=http://api:4000
ARG APP_NAME
ARG APP_FULL_NAME
ENV API_INTERNAL_URL=$API_INTERNAL_URL
RUN npm run build -w apps/web

FROM node:20-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static apps/web/.next/static
COPY --from=build /app/apps/web/public apps/web/public
USER node
CMD ["node", "apps/web/server.js"]
