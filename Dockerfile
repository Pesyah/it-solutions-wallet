FROM node:22-bookworm-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
FROM base AS build
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY prisma ./prisma
COPY tsconfig.json ./
COPY src ./src
RUN npm run build
FROM build AS migrate
CMD ["node_modules/.bin/prisma","migrate","deploy"]
FROM build AS production-deps
RUN npm prune --omit=dev --ignore-scripts
FROM base AS runtime
ENV NODE_ENV=production PORT=3917
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist
USER node
CMD ["node","dist/main.js"]
