FROM node:24.24.0-bookworm-slim AS check
ENV ASTRO_TELEMETRY_DISABLED=1
RUN npm install -g --allow-scripts=bun --no-update-notifier bun@1.5.0
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
RUN bunx playwright install --with-deps chromium
COPY . .
RUN bun run check

FROM scratch AS site
COPY --from=check /app/dist /
