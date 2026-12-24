FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js ./
ENV AUTH_DB=/data/auth.db AUTH_HOST=0.0.0.0
VOLUME /data
CMD ["node", "server.js"]
