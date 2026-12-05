FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN npm install --global pnpm@12.16.1

FROM base AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/engine/package.json packages/engine/
COPY packages/shared/package.json packages/shared/

FROM manifests AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM manifests AS production-dependencies
RUN pnpm --filter @academy/api... install --prod --frozen-lockfile

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
COPY --from=production-dependencies /app /app
COPY --from=build /app/apps/web/dist apps/web/dist
COPY --from=build /app/apps/api/src apps/api/src
COPY --from=build /app/apps/api/drizzle apps/api/drizzle
COPY --from=build /app/packages/engine/src packages/engine/src
COPY --from=build /app/packages/shared/src packages/shared/src
COPY --from=build /app/content content
COPY --from=build /app/docs/first-course.md /app/docs/CONTENT_FORMAT.md docs/

ENV NODE_ENV=production
ENV PORT=3001
ENV CONTENT_DIR=/app/content

USER node
EXPOSE 3001
WORKDIR /app/apps/api
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then((response) => process.exit(response.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "--import", "tsx", "src/prod.ts"]
