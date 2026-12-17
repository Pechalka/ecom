# Backend: Express API + SQLite (node:sqlite)
FROM node:23-slim
WORKDIR /app

RUN corepack enable
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/backend/package.json packages/backend/
COPY packages/client/package.json packages/client/
RUN pnpm install --frozen-lockfile

COPY packages/backend packages/backend

ENV NODE_ENV=production PORT=5100
EXPOSE 5100

CMD ["node", "packages/backend/src/server.js"]
