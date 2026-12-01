#!/bin/sh
set -eu

# The stock entrypoint only processes templates when CMD begins with "nginx".
# Render PORT here because this wrapper is PID 1 for graceful SIGTERM handling.
case "${PORT:-}" in
    ''|*[!0-9]*) echo "PORT must be a numeric container port" >&2; exit 1 ;;
esac
API_ORIGIN="${API_ORIGIN:-}"
API_UPSTREAM="${API_UPSTREAM:-http://127.0.0.1:3001}"
envsubst '${PORT} ${API_ORIGIN} ${API_UPSTREAM}' </etc/nginx/templates/default.conf.template >/etc/nginx/conf.d/default.conf

# Nginx uses QUIT to finish active requests. Translate container SIGTERM to
# that graceful shutdown instead of letting the shell exit ahead of Nginx.
nginx -g 'daemon off;' &
child=$!
trap 'kill -QUIT "$child" 2>/dev/null || :; wait "$child" || :' TERM INT
wait "$child" || :
