# syntax=docker/dockerfile:1
# ---- build ----
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- runtime (server bundle is self-contained: no node_modules) ----
FROM node:24-slim
ENV NODE_ENV=production \
    ACC_HOST=0.0.0.0 \
    ACC_PORT=8420 \
    ACC_DATA_DIR=/data \
    ACC_STATIC_DIR=/app/dist/client
WORKDIR /app
COPY --from=build /app/dist/client ./dist/client
COPY --from=build /app/dist/server ./dist/server
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 8420
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:8420/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server/index.mjs"]
