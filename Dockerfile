# Chitthi, the whole stack in one container: the app, a local model (Ollama) and a test inbox (Mailpit).
#   docker build -t chitthi . && docker run -p 7860:7860 chitthi
#   app: http://localhost:7860   test inbox: http://localhost:7860/mailpit/
# Everything is open source and runs inside the container: no API keys, and no email ever leaves it.

# Ollama (MIT) from the official image, minus the GPU runtimes a CPU-only host never loads (~3 GB)
FROM ollama/ollama:latest AS ollama
RUN rm -rf /usr/lib/ollama/cuda_* /usr/lib/ollama/rocm* /usr/lib/ollama/vulkan*

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=ollama /usr/bin/ollama /usr/bin/ollama
COPY --from=ollama /usr/lib/ollama /usr/lib/ollama

# Mailpit (MIT): catches every email the app sends and shows it in a web inbox
ARG TARGETARCH
ADD https://github.com/axllent/mailpit/releases/latest/download/mailpit-linux-${TARGETARCH}.tar.gz /tmp/mailpit.tgz
RUN tar -xzf /tmp/mailpit.tgz -C /usr/local/bin mailpit && rm /tmp/mailpit.tgz

# The model is baked into the image, so the first CV doesn't wait for a download
ENV OLLAMA_MODELS=/opt/ollama/models OLLAMA_MODEL=qwen2.5:1.5b
RUN (ollama serve >/dev/null 2>&1 &) && sleep 5 && ollama pull qwen2.5:1.5b && chmod -R a+rX /opt/ollama

# The app, built as uid 1000 (`node`), which is also what Hugging Face Spaces runs containers as
RUN corepack enable && mkdir /app && chown node:node /app
USER node
WORKDIR /app
ENV HOME=/home/node NEXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY --chown=node:node . .
RUN pnpm build

# The small CPU model reads CVs; the grounded templates write the drafts (see lib/email.ts).
ENV PORT=7860 DB_PATH=/tmp/chitthi.db SMTP_HOST=127.0.0.1 SMTP_PORT=1025 MAIL_VIEW_URL=/mailpit/ DRAFTS=template
EXPOSE 7860
CMD ["sh", "deploy/start.sh"]
