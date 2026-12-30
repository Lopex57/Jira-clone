FROM node:22-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && mkdir -p uploads && chown -R node:node /app/uploads /app/.next
USER node
EXPOSE 3000
CMD ["sh", "-c", "npm run db:migrate && npm start"]
