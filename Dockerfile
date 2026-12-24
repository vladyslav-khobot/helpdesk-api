FROM node:26.10.0-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:26.10.0-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json ./
COPY --from=deps /app/node_modules ./node_modules
COPY db/migrations ./db/migrations
COPY src ./src
USER node
EXPOSE 3000
CMD ["node", "src/main.ts"]
