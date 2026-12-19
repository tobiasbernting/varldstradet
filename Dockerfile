# syntax=docker/dockerfile:1
# The game server, shipping the browser game (packages/clientljs, drawn with LittleJS; the art is packages/art).

FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
COPY packages/clientljs/package.json packages/clientljs/
COPY packages/art/package.json packages/art/
RUN pnpm install --frozen-lockfile
COPY tsconfig.base.json ./
COPY packages/ packages/
# the painted cast (index and sheets) is bundled into the illustrated client
COPY illustrated/cast/sheets/ illustrated/cast/sheets/
RUN pnpm --filter @varldstradet/server run build
# Serve the painted client by default on the illustrated branch.
RUN pnpm --filter @varldstradet/clientljs run build --mode illustrated
# Production node_modules for the server only
RUN pnpm --filter @varldstradet/server deploy --prod --legacy /out/server

FROM node:24-alpine
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --from=build /out/server/node_modules ./node_modules
COPY --from=build /app/packages/server/dist ./dist
COPY --from=build /app/packages/server/drizzle ./drizzle
COPY --from=build /app/packages/clientljs/dist ./client
ENV CLIENT_DIST=/app/client MIGRATIONS_DIR=/app/drizzle
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/health || exit 1
USER node
CMD ["node", "dist/server/src/main.js"]
