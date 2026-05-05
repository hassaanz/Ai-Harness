# Build stage
FROM node:22-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
RUN npm ci

# Copy source code
COPY . .

# Build the app
RUN npm run build

# Production stage
FROM node:22-alpine AS production

WORKDIR /app

# Install spacetime CLI for the app to use
RUN apk add --no-cache curl bash && \
    curl -sSf https://install.spacetimedb.com | bash -s -- -y && \
    mv /root/.spacetime/bin/spacetime /usr/local/bin/

# Copy built app from builder
COPY --from=builder /app/.output ./.output
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/spacetimedb ./spacetimedb

# Install only production dependencies
RUN npm ci --only=production

# Create startup script
RUN echo '#!/bin/bash\n\
echo "Waiting for SpacetimeDB..."\n\
sleep 5\n\
echo "Publishing SpacetimeDB module..."\n\
cd /app/spacetimedb\n\
spacetime publish --server spacetimedb:3000 ai-harness || true\n\
cd /app\n\
echo "Starting AI Harness..."\n\
node .output/server/index.mjs' > /app/start.sh && chmod +x /app/start.sh

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

CMD ["/app/start.sh"]
