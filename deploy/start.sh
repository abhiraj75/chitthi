#!/bin/sh
# Start the model (when this image has one) and the test inbox in the background, then the app in front.
command -v ollama >/dev/null && ollama serve >/tmp/ollama.log 2>&1 &
mailpit --smtp 127.0.0.1:1025 --listen 127.0.0.1:8025 --webroot /mailpit/ >/tmp/mailpit.log 2>&1 &
exec node_modules/.bin/next start -p "${PORT:-7860}" -H 0.0.0.0
