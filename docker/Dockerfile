# Multi-stage build for minimal image size

# Stage 1: Build
FROM node:20-alpine AS builder

WORKDIR /build

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install dependencies (including dev dependencies for build)
RUN npm ci

# Copy source code
COPY src ./src

# Build TypeScript
RUN npm run build

# Stage 2: Runtime
FROM node:20-alpine

WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S sftpuser && \
    adduser -u 1001 -S sftpuser -G sftpuser

# Install runtime dependencies only
COPY package*.json ./
RUN npm ci --only=production && \
    npm cache clean --force

# Copy built application from builder
COPY --from=builder /build/dist ./dist

# Create directories
RUN mkdir -p /app/config /app/keys /app/logs && \
    chown -R sftpuser:sftpuser /app

# Install openssh for key generation
RUN apk add --no-cache openssh-keygen

# Copy entrypoint script
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

# Switch to non-root user
USER sftpuser

# Expose SFTP port
EXPOSE 2222

ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "dist/index.js"]
