# Vitest 5 y el provisionamiento existente del proyecto requieren Node 22.
FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000

# El proyecto usa imports ESM sin extensión; tsx los resuelve de forma segura
# en ejecución sin exponer el servidor de desarrollo (nodemon).
CMD ["node", "--import", "tsx", "src/index.ts"]
