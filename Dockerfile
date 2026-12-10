# syntax=docker/dockerfile:1
#
# Hosted demo: the static dashboard plus the server-side signer.
#
#   docker build -t traccion-demo .
#   docker run -p 4173:4173 \
#     -e DEMETER_API_KEY=... -e DEMO_MNEMONIC="..." traccion-demo
#
# The frontend is built WITHOUT any VITE_* provider key: the dashboard reads
# /api/status, so the provider key and the mnemonic stay on the server.

FROM node:22-bookworm AS build
ENV NODE_OPTIONS=--max-old-space-size=2048
WORKDIR /app

# The off-chain build bundles blueprint/plutus.json, so it must exist first.
COPY blueprint blueprint
COPY off-chain/package.json off-chain/package-lock.json off-chain/
RUN cd off-chain && npm ci --no-audit --no-fund
COPY off-chain off-chain
RUN cd off-chain && npm run build

COPY frontend/package.json frontend/package-lock.json frontend/
RUN cd frontend && npm ci --no-audit --no-fund
COPY frontend frontend
RUN cd frontend && npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4173

COPY --from=build /app/off-chain/node_modules off-chain/node_modules
COPY --from=build /app/off-chain/dist off-chain/dist
COPY off-chain/package.json off-chain/campaigns.json off-chain/settings.json off-chain/
COPY --from=build /app/frontend/dist frontend/dist
COPY server/demo.mjs server/demo.mjs
COPY .env .env

EXPOSE 4173
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s \
  CMD node -e "fetch('http://127.0.0.1:4173/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/demo.mjs"]
