FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json ./
RUN npm config set strict-ssl false && npm config set registry http://registry.npmjs.org/ && npm ci

# Copy source and build
COPY . .
RUN npm run build

# Use a scratch-like image — nothing needs to run, output is the artifact
FROM alpine:3.19
WORKDIR /output
COPY --from=builder /app/.output ./
