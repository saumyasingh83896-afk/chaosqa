# ChaosQA Playwright Backend — Ready for Railway / Render / Fly.io
# Uses Microsoft's official Playwright image with Chromium + OS deps pre-installed.

FROM mcr.microsoft.com/playwright:v1.66.1-noble

WORKDIR /app

# Install dependencies first for better layer caching
COPY package.json package-lock.json* ./
RUN npm ci --include=dev || npm install

# Copy TypeScript source and compile
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Ensure Chromium binary is present and runtime env is production
ENV NODE_ENV=production
ENV PORT=4000

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/index.js"]
