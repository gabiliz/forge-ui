# Token Studio: the API, which also serves the built web app. Setup: docs/token-studio.md.
FROM node:24-alpine AS base
RUN npm install --global pnpm@10.8.1
WORKDIR /app
COPY . .

FROM base AS build
RUN pnpm install --frozen-lockfile --filter "@gabiliz/forge-studio..." --filter "@gabiliz/forge-api..." --filter forge-ui
RUN pnpm exec turbo run build --filter=@gabiliz/forge-studio --filter=@gabiliz/forge-api

FROM base
ENV NODE_ENV=production
# --ignore-scripts skips the git hooks setup, which is a development dependency.
RUN pnpm install --prod --frozen-lockfile --ignore-scripts --filter "@gabiliz/forge-api..."
WORKDIR /app/apps/api
# `prisma version` downloads the migration engine now instead of on every start.
RUN pnpm exec prisma version
COPY --from=build /app/apps/api/generated generated
COPY --from=build /app/apps/studio/dist /app/apps/studio/dist
ENV HOST=0.0.0.0 STUDIO_DIST=/app/apps/studio/dist
USER node
EXPOSE 4000
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node src/server.ts"]
