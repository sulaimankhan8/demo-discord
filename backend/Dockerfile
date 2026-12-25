# syntax=docker/dockerfile:1
# ---- install ----
FROM node:22-bookworm-slim AS deps
WORKDIR /app

# The voice worker is a separate program. mediasoup's own installer picks a download by the
# kernel of the machine building the image, and compiles for many minutes (needing gigabytes of
# memory) when there is none. This one build also works on older kernels, so always use it.
# When mediasoup is upgraded, change the version and the checksum (the build stops if they differ).
ARG MEDIASOUP_VERSION=3.19.17
ADD --checksum=sha256:2b4e6f31b2fd210ab0f60820221e997716391630d16f21ddb839838409cccdcd \
  https://github.com/versatica/mediasoup/releases/download/${MEDIASOUP_VERSION}/mediasoup-worker-${MEDIASOUP_VERSION}-linux-x64-kernel6.tgz /tmp/worker.tgz
RUN tar -xzf /tmp/worker.tgz -C /usr/local/bin && chmod 755 /usr/local/bin/mediasoup-worker
ENV MEDIASOUP_WORKER_BIN=/usr/local/bin/mediasoup-worker

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund \
  && node -e "const v=require('./node_modules/mediasoup/package.json').version; if (v!==process.argv[1]) { console.error('mediasoup is '+v+' but MEDIASOUP_VERSION is '+process.argv[1]); process.exit(1) }" "$MEDIASOUP_VERSION"

# ---- run ----
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production MEDIASOUP_WORKER_BIN=/usr/local/bin/mediasoup-worker
COPY --from=deps /usr/local/bin/mediasoup-worker /usr/local/bin/
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
USER node
EXPOSE 4000
CMD ["node", "src/server.js"]
