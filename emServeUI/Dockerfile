# Build stage
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm config set strict-ssl false && npm config set registry http://registry.npmjs.org/ && npm ci --include=dev
COPY . .
RUN npm run build

# Production stage
FROM nginx:alpine
# Copy built static files to Nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Modify Nginx configuration to listen on port 5174
RUN sed -i 's/listen  *80;/listen 5174;/g' /etc/nginx/conf.d/default.conf

EXPOSE 5174
CMD ["nginx", "-g", "daemon off;"]
