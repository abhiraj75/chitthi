# The hosted demo (Render free: 512 MB RAM): the app and its Mailpit test inbox, without the local model.
# CV reading and drafting call an OpenAI-compatible API (LLM_API_KEY, set in Render, never in the repo);
# with no key the app falls back to its rule-based reader and templates. The full image is ../Dockerfile.
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*

COPY --from=axllent/mailpit:latest /mailpit /usr/local/bin/mailpit

RUN corepack enable && mkdir /app && chown node:node /app
USER node
WORKDIR /app
ENV HOME=/home/node NEXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY --chown=node:node . .
# Version-skew protection: a page still open from the previous deploy reloads itself instead of
# sending a form the new build doesn't know (which would 404). Render passes the commit as a build arg.
ARG RENDER_GIT_COMMIT
ENV NEXT_DEPLOYMENT_ID=$RENDER_GIT_COMMIT
RUN pnpm build

ENV DB_PATH=/tmp/chitthi.db SMTP_HOST=127.0.0.1 SMTP_PORT=1025 MAILPIT_URL=http://127.0.0.1:8025 NODE_OPTIONS=--max-old-space-size=384
EXPOSE 10000
CMD ["sh", "deploy/start.sh"]
