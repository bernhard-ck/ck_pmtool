FROM node:24-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps

COPY . .

RUN npm run build

FROM node:24-slim

WORKDIR /app

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/vite.config.ts ./

EXPOSE 5173

# Using preview mode for test deployment to keep it simple
CMD ["npm", "run", "preview", "--", "--port", "5173", "--host"]
