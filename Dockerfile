FROM node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS build

ARG GIT_COMMIT=unknown
ARG QA_RUN_ID=unassigned
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
RUN node scripts/qa/hash-dist.mjs /app/dist /app/qa-dist-manifest.json "${GIT_COMMIT}" "${QA_RUN_ID}"

FROM node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS runtime

ARG GIT_COMMIT=unknown
ARG QA_RUN_ID=unassigned
ENV NODE_ENV=production \
    PORT=4173 \
    GIT_COMMIT=${GIT_COMMIT} \
    QA_RUN_ID=${QA_RUN_ID}
WORKDIR /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/qa-dist-manifest.json ./qa-dist-manifest.json
COPY --chown=node:node scripts/qa/serve-dist.mjs ./serve-dist.mjs
LABEL org.opencontainers.image.source="https://github.com/SalvadorAndrade/qr-studio" \
      org.opencontainers.image.revision="${GIT_COMMIT}" \
      com.qrstudio.qa.run-id="${QA_RUN_ID}"
USER node
EXPOSE 4173
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=10 \
  CMD node -e "fetch('http://127.0.0.1:4173/').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "/app/serve-dist.mjs"]
