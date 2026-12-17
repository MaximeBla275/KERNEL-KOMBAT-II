# KERNEL KOMBAT II — image pour Coolify (HTTP statique + WebSocket /ws sur un seul port)
FROM node:26-alpine

WORKDIR /app

# Dépendances d'abord pour profiter du cache Docker (npm ci = reproductible, lockfile requis)
COPY package.json package-lock.json ./
RUN npm ci

# Code + assets, puis build du client (dist/)
COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/data
# SESSION_SECRET n'est PAS définie ici : à fournir à l'exécution uniquement (jamais dans Git ni dans les logs)

EXPOSE 3000
VOLUME ["/data"]

# Healthcheck : le serveur répond sur GET /api/health (voir server/index.ts)
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

# server/index.ts sert dist/ en statique et le WebSocket sur /ws (voir server/, IS_PROD)
CMD ["npm", "start"]
