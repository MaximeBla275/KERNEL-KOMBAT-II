# KERNEL KOMBAT II — image pour Coolify (HTTP statique + WebSocket /ws sur un seul port)
FROM node:26-alpine

WORKDIR /app

# Dépendances d'abord pour profiter du cache Docker
COPY package.json package-lock.json ./
RUN npm install

# Code + assets, puis build du client (dist/)
COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/data

EXPOSE 3000
VOLUME ["/data"]

# server/index.ts sert dist/ en statique et le WebSocket sur /ws (voir server/, IS_PROD)
CMD ["npm", "start"]
