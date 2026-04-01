FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY services/auth/package*.json ./

# Install dependencies
RUN npm install --only=production

# Copy source code and docs
COPY services/auth/src ./src
COPY ../docs /docs

# Health check
HEALTHCHECK --interval=10s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:5001/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

# Start service
EXPOSE 5001
CMD ["npm", "start"]
