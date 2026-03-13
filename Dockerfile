# Build stage
FROM node:20-slim AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Use npm install (not ci) to handle overrides properly
RUN npm install

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Copy constitution file to dist (required for constitutional bootstrap)
RUN cp server/biollm/constitutional/substrate/symbiosis_constitution_v1.0.txt dist/

# Production stage
FROM node:20-slim AS runner

WORKDIR /app

# Copy built assets and dependencies
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# Set environment
ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=2048"

# Expose port (Railway sets PORT automatically)
EXPOSE 3000

# Start the application
CMD ["npm", "run", "start"]
